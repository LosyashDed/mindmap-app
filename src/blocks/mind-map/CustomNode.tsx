import { memo } from 'react';
import { Handle, Position, type NodeProps } from 'reactflow';
import type { MindMapNodeData } from '@/types';
import './custom-node.css';

interface CustomNodeProps extends NodeProps<MindMapNodeData & { highlighted?: boolean }> {}

/**
 * Кастомный узел React Flow с поддержкой формы и цвета.
 * Использует БЭМ-классы: custom-node, custom-node--shape-*, custom-node--color-*.
 * Завёрнут в React.memo, потому что в большой карте узлы рендерятся часто.
 */
const CustomNodeImpl = ({ data, selected }: CustomNodeProps) => {
  const classes = [
    'custom-node',
    `custom-node--shape-${data.shape}`,
    `custom-node--color-${data.color}`,
    selected ? 'custom-node--selected' : '',
    data.highlighted ? 'custom-node--highlighted' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes}>
      <Handle
        type="target"
        position={Position.Left}
        className="custom-node__handle custom-node__handle--target"
      />
      <div className="custom-node__label">{data.label}</div>
      <Handle
        type="source"
        position={Position.Right}
        className="custom-node__handle custom-node__handle--source"
      />
    </div>
  );
};

export const CustomNode = memo(CustomNodeImpl);
CustomNode.displayName = 'CustomNode';
