import React, { useState } from 'react';

import {
    DndContext,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
    DropAnimation,
    PointerSensor,
    closestCenter,
    defaultDropAnimationSideEffects,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { AlphaButton } from '@/components/alpha/AlphaButton';

const Item = React.forwardRef<
    HTMLDivElement,
    {
        item: string;
        index: number;
        status: 'idle' | 'correct' | 'incorrect';
        isFirst: boolean;
        isLast: boolean;
        onMove?: (index: number, direction: -1 | 1) => void;
        dragOverlay?: boolean;
        style?: React.CSSProperties;
        // Props dnd-kit
        attributes?: object;
        listeners?: object;
    }
>(({ item, index, status, dragOverlay, style, attributes, listeners }, ref) => {
    return (
        <div
            ref={ref}
            style={style}
            {...attributes} // attributs
            {...listeners} // évènements touch
            className={`flex touch-none items-center justify-between rounded border p-3 select-none ${dragOverlay ? 'z-50 scale-105 cursor-grabbing shadow-xl' : 'cursor-grab'} ${
                status === 'correct'
                    ? 'border-brand-emerald bg-brand-emerald/10'
                    : status === 'incorrect'
                      ? 'border-brand-error bg-brand-error/10'
                      : 'bg-surface border-border'
            } `}
        >
            <div className="flex flex-1 items-center">
                <span className="pointer-events-none font-mono text-sm">
                    <span className="text-muted mr-3">{index + 1}.</span>
                    {item}
                </span>
            </div>
        </div>
    );
});
Item.displayName = 'Item';

interface SortableItemProps {
    item: string;
    index: number;
    status: 'idle' | 'correct' | 'incorrect';
    isFirst: boolean;
    isLast: boolean;
    onMove: (index: number, direction: -1 | 1) => void;
}

const SortableItem = (props: SortableItemProps) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: props.item,
    });

    const style = {
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
    };

    return (
        <Item
            ref={setNodeRef}
            style={style}
            attributes={attributes}
            listeners={listeners}
            {...props}
        />
    );
};

export const QuizSortableList = ({
    items,
    onReorder,
    onValidate,
    status,
}: {
    items: string[];
    onReorder: (newItems: string[]) => void;
    onValidate: () => void;
    status: 'idle' | 'correct' | 'incorrect';
}) => {
    const [activeId, setActiveId] = useState<string | null>(null);
    const variant = status === 'incorrect' ? 'danger' : 'primary';

    // config des capteurs
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8, // drag après avoir bougé de plus de 8px
            },
        })
    );

    const handleDragStart = (event: DragStartEvent) => {
        if (status !== 'idle') return;
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = items.indexOf(active.id as string);
            const newIndex = items.indexOf(over.id as string);
            onReorder(arrayMove(items, oldIndex, newIndex));
        }
    };

    const handleManualMove = (index: number, direction: -1 | 1) => {
        const newIndex = index + direction;
        if (newIndex < 0 || newIndex >= items.length) return;
        onReorder(arrayMove(items, index, newIndex));
    };

    const dropAnimation: DropAnimation = {
        sideEffects: defaultDropAnimationSideEffects({
            styles: {
                active: {
                    opacity: '0.5',
                },
            },
        }),
    };

    return (
        <div className="space-y-3">
            <p className="text-muted text-center text-xs italic">
                Glissez les éléments pour ordonner la liste
            </p>

            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
            >
                <SortableContext items={items} strategy={verticalListSortingStrategy}>
                    <div className="space-y-3">
                        {items.map((item, index) => (
                            <SortableItem
                                key={item}
                                item={item}
                                index={index}
                                status={status}
                                isFirst={index === 0}
                                isLast={index === items.length - 1}
                                onMove={handleManualMove}
                            />
                        ))}
                    </div>
                </SortableContext>

                <DragOverlay dropAnimation={dropAnimation}>
                    {activeId ? (
                        <Item
                            item={activeId}
                            index={items.indexOf(activeId)}
                            status={status}
                            isFirst={false}
                            isLast={false}
                            dragOverlay
                        />
                    ) : null}
                </DragOverlay>
            </DndContext>

            <AlphaButton
                onClick={onValidate}
                disabled={status !== 'idle'}
                variant={variant}
                fullWidth
            >
                {status === 'idle'
                    ? "VALIDER L'ORDRE"
                    : status === 'correct'
                      ? 'ORDRE CORRECT'
                      : 'ORDRE INCORRECT'}
            </AlphaButton>
        </div>
    );
};
