import { useRef, useState, useEffect } from 'react';
import type {
  SketchpadProps,
  CanvasElement,
  SVGElement,
} from '../types/drawing';
import './Sketchpad.css';

export function Sketchpad({ canvasElements, onClear }: SketchpadProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredComponent, setHoveredComponent] = useState<string | null>(null);

  const width = 800;
  const height = 600;

  // Handle zoom with wheel event using a direct DOM event listener
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setScale((prev) => Math.max(0.5, Math.min(3, prev * delta)));
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setTranslate({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleReplay = () => {
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 3000);
  };

  // Render a single SVG element within a component
  const renderSvgElement = (
    element: SVGElement,
    index: number,
    canvasElement: CanvasElement
  ): JSX.Element | null => {
    const { type, attrs, children } = element;

    // Scale element attributes relative to the component's position
    const scaledAttrs: Record<string, string | number | undefined> = {};
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'text-content') return; // Handle separately for text

      // Convert kebab-case to camelCase for React
      const camelKey = key.replace(/-([a-z])/g, (_, letter) =>
        letter.toUpperCase()
      );

      // Scale coordinates relative to component
      if (
        [
          'x',
          'y',
          'x1',
          'y1',
          'x2',
          'y2',
          'cx',
          'cy',
          'width',
          'height',
          'r',
          'rx',
          'ry',
        ].includes(key)
      ) {
        const numValue = Number(value);
        const componentWidth = (canvasElement.position.width / 100) * width;
        const componentHeight = (canvasElement.position.height / 100) * height;

        if (
          key.includes('x') ||
          key === 'width' ||
          key === 'cx' ||
          (key.includes('r') && !key.includes('y'))
        ) {
          scaledAttrs[camelKey] = (numValue / 100) * componentWidth;
        } else if (key.includes('y') || key === 'height' || key === 'cy') {
          scaledAttrs[camelKey] = (numValue / 100) * componentHeight;
        } else {
          scaledAttrs[camelKey] =
            (numValue / 100) * Math.min(componentWidth, componentHeight);
        }
      }
      // Handle paths with d attribute specially
      else if (key === 'd' && typeof value === 'string') {
        const componentWidth = (canvasElement.position.width / 100) * width;
        const componentHeight = (canvasElement.position.height / 100) * height;
        scaledAttrs.d = scaleSvgPath(
          value,
          componentWidth / 100,
          componentHeight / 100
        );
      }
      // Handle points attribute for polygon/polyline
      else if (key === 'points' && typeof value === 'string') {
        const componentWidth = (canvasElement.position.width / 100) * width;
        const componentHeight = (canvasElement.position.height / 100) * height;
        scaledAttrs.points = scalePolygonPoints(
          value,
          componentWidth / 100,
          componentHeight / 100
        );
      }
      // Handle font size
      else if (key === 'font-size') {
        const numValue = Number(value);
        const componentSize = Math.min(
          (canvasElement.position.width / 100) * width,
          (canvasElement.position.height / 100) * height
        );
        scaledAttrs.fontSize = (numValue / 100) * componentSize * 2;
      }
      // All other attributes
      else {
        scaledAttrs[camelKey] = value;
      }
    });

    const animationProps = {
      className: isAnimating ? 'animating' : '',
      style: {
        animationDelay: `${index * 0.1}s`,
      },
    };

    // Recursively render children if present
    const renderedChildren = children
      ? children.map((child, childIndex) =>
          renderSvgElement(child, childIndex, canvasElement)
        )
      : null;

    // Render the element based on its type
    switch (type) {
      case 'g':
        return (
          <g
            key={`g-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          >
            {renderedChildren}
          </g>
        );
      case 'line':
        return (
          <line
            key={`line-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'circle':
        return (
          <circle
            key={`circle-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'rect':
        return (
          <rect
            key={`rect-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'ellipse':
        return (
          <ellipse
            key={`ellipse-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'path':
        return (
          <path
            key={`path-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'polygon':
        return (
          <polygon
            key={`polygon-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'polyline':
        return (
          <polyline
            key={`polyline-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          />
        );
      case 'text': {
        const textContent = (attrs['text-content'] as string) || '';
        return (
          <text
            key={`text-${canvasElement.id}-${index}`}
            {...scaledAttrs}
            {...animationProps}
          >
            {textContent}
          </text>
        );
      }
      default:
        return null;
    }
  };

  // Helper function to scale SVG paths - simplified version
  function scaleSvgPath(
    pathData: string,
    scaleX: number,
    scaleY: number
  ): string {
    // Basic scaling implementation
    // In a real app, you might want a more sophisticated SVG path parser
    return pathData;
  }

  // Helper function to scale polygon points
  function scalePolygonPoints(
    points: string,
    scaleX: number,
    scaleY: number
  ): string {
    return points
      .trim()
      .split(/\s+/)
      .map((point) => {
        const [x, y] = point.split(',').map(parseFloat);
        return `${x * scaleX},${y * scaleY}`;
      })
      .join(' ');
  }

  // Render component and all its elements
  const renderComponent = (component: CanvasElement) => {
    const x = (component.position.x / 100) * width;
    const y = (component.position.y / 100) * height;
    const w = (component.position.width / 100) * width;
    const h = (component.position.height / 100) * height;

    const isHovered = hoveredComponent === component.id;

    return (
      <g
        key={component.id}
        className={`canvas-component ${isHovered ? 'hovered' : ''} ${
          isAnimating ? 'animating' : ''
        }`}
        transform={`translate(${x}, ${y})`}
        onMouseEnter={() => setHoveredComponent(component.id)}
        onMouseLeave={() => setHoveredComponent(null)}
      >
        {/* Debug rectangle to show component boundaries */}
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          className='component-debug-border'
          stroke={isHovered ? '#4285f4' : 'rgba(255,255,255,0.1)'}
          strokeDasharray={isHovered ? 'none' : '2,2'}
          fill='none'
        />

        {/* Component elements */}
        {component.elements.map((el, idx) =>
          renderSvgElement(el, idx, component)
        )}

        {/* Component label (when hovered) */}
        {isHovered && (
          <g className='component-label'>
            <rect
              x={0}
              y={-20}
              width={w}
              height={20}
              fill='rgba(66, 133, 244, 0.8)'
            />
            <text x={5} y={-5} fill='white' fontSize={12}>
              {component.name}
            </text>
          </g>
        )}
      </g>
    );
  };

  return (
    <div className='sketchpad-container'>
      <div className='sketchpad-controls'>
        <button
          onClick={handleReplay}
          disabled={canvasElements.length === 0 || isAnimating}
        >
          Replay Animation
        </button>
        <button onClick={onClear} disabled={canvasElements.length === 0}>
          Clear
        </button>
        <span className='zoom-info'>Zoom: {Math.round(scale * 100)}%</span>
        {hoveredComponent && (
          <span className='component-info'>
            Selected:{' '}
            {canvasElements.find((c) => c.id === hoveredComponent)?.name || ''}
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        className='sketchpad-canvas'
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg
          ref={svgRef}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{
            transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
            cursor: isDragging ? 'grabbing' : 'grab',
          }}
        >
          {/* Dark background */}
          <rect width={width} height={height} fill='#202020' />

          {/* Grid lines */}
          <g className='grid-lines'>
            {[...Array(11)].map((_, i) => (
              <line
                key={`gridh-${i}`}
                x1={0}
                y1={(i * height) / 10}
                x2={width}
                y2={(i * height) / 10}
                stroke='rgba(255,255,255,0.05)'
              />
            ))}
            {[...Array(11)].map((_, i) => (
              <line
                key={`gridv-${i}`}
                x1={(i * width) / 10}
                y1={0}
                x2={(i * width) / 10}
                y2={height}
                stroke='rgba(255,255,255,0.05)'
              />
            ))}
          </g>

          {/* Render each component */}
          {canvasElements.map(renderComponent)}
        </svg>
      </div>

      {canvasElements.length > 0 && (
        <div className='component-list'>
          <h3>Components</h3>
          <ul>
            {canvasElements.map((comp) => (
              <li
                key={comp.id}
                className={hoveredComponent === comp.id ? 'selected' : ''}
                onClick={() =>
                  setHoveredComponent(
                    comp.id === hoveredComponent ? null : comp.id
                  )
                }
              >
                {comp.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
