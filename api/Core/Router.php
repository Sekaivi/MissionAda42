<?php
// core/Router.php
namespace App\Core;

use App\Config\Config;

$config = Config::getInstance();
define('BASE_PATH', $config->get('BASE_PATH'));

class Router
{
    private array $routes = [];
    private string $currentGroupPrefix = '';
    private array $currentGroupMiddleware = [];
    private bool $inGroupContext = false;

    /**
     * @var int[] Indices des routes ajoutées par le dernier appel à group()
     */
    private array $lastGroupIndices = [];

    /**
     * Nettoie le contexte du dernier groupe pour éviter que de futurs appels n'agissent dessus
     */
    private function clearLastGroupContext(): void
    {
        if (!empty($this->lastGroupIndices)) {
            $this->lastGroupIndices = [];
        }
    }

    public function register(string $method, string $pattern, array $handler)
    {
        if (!$this->inGroupContext) {
            $this->clearLastGroupContext();
        }

        $fullPattern = $this->currentGroupPrefix . $pattern;
        $regex = preg_replace('#\{([a-zA-Z0-9_]+)\}#', '(?P<$1>[^/]+)', $fullPattern);
        $regex = '#^' . $regex . '$#';

        $this->routes[] = [
            'method'     => strtoupper($method),
            'raw_pattern'=> $fullPattern,
            'pattern'    => $regex,
            'handler'    => $handler,
            'middleware' => $this->currentGroupMiddleware ? array_values($this->currentGroupMiddleware) : [],
        ];

        return $this;
    }

    public function group(string $prefix, callable $callback)
    {
        $this->clearLastGroupContext();

        // sauvegarder l'état
        $prevPrefix = $this->currentGroupPrefix;
        $prevMiddleware = $this->currentGroupMiddleware;
        $prevInGroup = $this->inGroupContext;

        // mémoriser l'index de DÉBUT
        $startIndex = count($this->routes);

        // entrer dans le groupe
        $this->currentGroupPrefix = $prevPrefix . $prefix;
        $this->inGroupContext = true;
        $this->currentGroupMiddleware = []; // les sous-groupes ne doivent pas hériter le MW du parent automatiquement

        // enregistrement (qui va ajouter des routes)
        $callback($this);

        // restaurer l'état
        $this->currentGroupPrefix = $prevPrefix;
        $this->currentGroupMiddleware = $prevMiddleware;
        $this->inGroupContext = $prevInGroup;

        // mémoriser tous les indices ajoutés dans ce groupe
        $endIndex = count($this->routes) - 1;
        if ($endIndex >= $startIndex) {
            // Le groupe a ajouté des routes => mémorise la plage d'indices
            $this->lastGroupIndices = range($startIndex, $endIndex);
        } else {
            $this->lastGroupIndices = []; // vide
        }

        return $this;
    }

    public function middleware(callable $fn)
    {
        if (!empty($this->lastGroupIndices)) {
            // groupe => appliquer le middleware à toutes les sous-routes
            foreach ($this->lastGroupIndices as $index) {
                $this->routes[$index]['middleware'][] = $fn;
            }

        } else if ($this->inGroupContext) {
            // middleware défini dans le callback du groupe
            $this->currentGroupMiddleware[] = $fn;
        } else {
            // middleware sur une route unique
            $last = count($this->routes) - 1;
            if ($last >= 0) {
                $this->clearLastGroupContext();
                $this->routes[$last]['middleware'][] = $fn;
            }
        }
        return $this;
    }

    public function dispatch(string $method, string $uri, array $bodyParams = [])
    {
        $this->clearLastGroupContext();

        $path = parse_url($uri, PHP_URL_PATH);

        if (defined('BASE_PATH') && BASE_PATH !== '' && BASE_PATH !== '/') {
            $path = preg_replace('#^' . preg_quote(BASE_PATH, '#') . '#', '', $path);
        }
        if ($path === '') $path = '/';

        foreach ($this->routes as $route) {
            if ($route['method'] === strtoupper($method) && preg_match($route['pattern'], $path, $matches)) {
                // Params d'URL
                $urlParams = [];
                foreach ($matches as $key => $value) {
                    if (!is_int($key)) $urlParams[$key] = $value;
                }

                // exécuter les middlewares
                if (!empty($route['middleware'])) {
                    foreach ($route['middleware'] as $mw) {

                        $allParams = array_merge($urlParams, $bodyParams);
                        $result = $mw($urlParams, $bodyParams);

                        if ($result === false) {
                            // middleware a bloqué sans réponse => 403 par défaut
                            http_response_code(403);
                            echo json_encode([
                                'status' => false,
                                'msg' => 'Accès interdit par middleware',
                            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
                            return;
                        }
                        // si le middleware retourne un tableau, on suppose qu'il a répondu
                        if (is_array($result) && isset($result['status']) && $result['status'] === false) {
                            echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
                            return;
                        }
                        // si $result === true ou null => on continue
                    }
                }

                // appeler le contrôleur
                [$class, $func] = $route['handler'];
                $controller = new $class();
                $result = $controller->$func($urlParams, $bodyParams);

                echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
                return;
            }
        }

        // 404 enrichi
        http_response_code(404);
        echo json_encode([
            'status'       => false,
            'msg'          => 'Route non trouvée',
            'method'       => strtoupper($method),
            'request_uri'  => $uri,
            'parsed_path'  => $path,
            'base_path'    => defined('BASE_PATH') ? BASE_PATH : '',
            'registered_routes' => array_map(function ($r) {
                return [
                    'method'  => $r['method'],
                    'pattern' => BASE_PATH . $r['raw_pattern'] ?? $r['pattern'],
                ];
            }, $this->routes)
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    }
}