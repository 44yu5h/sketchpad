import { useState } from 'react';
import type { CanvasElement } from '../types/drawing';

interface UseDrawingAIResult {
  generateDrawing: (prompt: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  canvasElements: CanvasElement[];
  progress: string;
  iteration: number;
}

const SYSTEM_PROMPT = `You are a precise SVG diagram generator. You output only JSON with SVG elements, no prose.
You convert text descriptions into structured JSON representing SVG components positioned on a canvas.

For each drawing request, create 3-8 distinct SVG components that together form the complete drawing.

OUTPUT FORMAT:
{
  "canvasElements": [
    {
      "id": "unique-id-1",
      "name": "Component Name",
      "description": "What this component represents",
      "position": {
        "x": 10,       // x position (0-100 scale)
        "y": 20,       // y position (0-100 scale)
        "width": 30,   // width (0-100 scale)
        "height": 40   // height (0-100 scale)
      },
      "elements": [
        // Array of SVG elements for this component
        {"type": "rect", "attrs": {"x": 0, "y": 0, "width": 100, "height": 100, "stroke": "white", "fill": "none", "stroke-width": 1}},
        {"type": "circle", "attrs": {"cx": 50, "cy": 50, "r": 25, "stroke": "white", "fill": "none"}}
      ]
    },
    // More canvas elements...
  ]
}

IMPORTANT RULES:
1. Each canvasElement represents a logical part of the drawing (e.g., "battery", "bulb", "switch")
2. Position values (x,y,width,height) use 0-100 scale for the full canvas
3. Elements inside each component use 0-100 scale RELATIVE TO THAT COMPONENT
4. Use white stroke/fill for all elements (dark mode theme)
5. Keep components small, focused, and simple
6. Ensure proper spacing between components
7. Add text labels where helpful (use white fill for text)

For connectors between components, create separate canvas elements that specifically handle the connections.`;

const REFINEMENT_PROMPT = `You are improving a complex diagram that's split into multiple SVG components positioned on a canvas.

Original request: {originalPrompt}

Current diagram components:
{currentComponents}

Analyze the current components and improve them by:
1. Ensuring proper positioning and sizing of all components
2. Adding any missing components or connections
3. Improving the internal SVG elements of each component
4. Ensuring white stroke/fill for dark mode visibility
5. Adding or improving text labels where helpful

Return a complete, improved version using the same JSON format.`;

// Example fallback element if API fails
const FALLBACK_CANVAS_ELEMENTS: CanvasElement[] = [
  {
    id: 'fallback-1',
    name: 'Sample Component',
    description: 'A simple sample component',
    position: { x: 10, y: 10, width: 80, height: 80 },
    elements: [
      {
        type: 'rect',
        attrs: {
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          stroke: 'white',
          fill: 'none',
          'stroke-width': 1,
        },
      },
      {
        type: 'line',
        attrs: {
          x1: 0,
          y1: 0,
          x2: 100,
          y2: 100,
          stroke: 'white',
          'stroke-width': 1,
        },
      },
      {
        type: 'line',
        attrs: {
          x1: 0,
          y1: 100,
          x2: 100,
          y2: 0,
          stroke: 'white',
          'stroke-width': 1,
        },
      },
    ],
  },
];

const MAX_ITERATIONS = 3;

export function useDrawingAI(): UseDrawingAIResult {
  const [canvasElements, setCanvasElements] = useState<CanvasElement[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string>('');
  const [iteration, setIteration] = useState<number>(0);

  const generateDrawing = async (prompt: string) => {
    setIsLoading(true);
    setError(null);
    setProgress('Analyzing drawing requirements...');
    setIteration(0);

    try {
      const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY;

      if (!apiKey) {
        console.warn('No API key found, using fallback drawing');
        setCanvasElements(FALLBACK_CANVAS_ELEMENTS);
        setProgress('No API key - using fallback');
        setIsLoading(false);
        return;
      }

      console.log(
        '🎨 Starting multi-component drawing generation for:',
        prompt
      );

      // Initial generation
      setProgress('Creating component-based drawing...');
      let elements = await generateInitialComponents(apiKey, prompt);
      setCanvasElements(elements);
      setIteration(1);

      console.log('✅ Initial components created:', elements.length);

      // Iterative refinement
      for (let i = 1; i <= MAX_ITERATIONS; i++) {
        setIteration(i + 1);
        setProgress(`Refining components (pass ${i}/${MAX_ITERATIONS})...`);

        const improvedElements = await refineComponents(
          apiKey,
          prompt,
          elements
        );

        if (improvedElements && improvedElements.length > 0) {
          elements = improvedElements;
          setCanvasElements(elements);
          console.log(
            `✨ Refinement ${i} complete - ${elements.length} components`
          );
        }

        if (i === MAX_ITERATIONS) {
          setProgress(`Drawing complete with ${elements.length} components`);
        }
      }
    } catch (err) {
      console.error('❌ Error generating drawing:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to generate drawing'
      );
      setCanvasElements(FALLBACK_CANVAS_ELEMENTS);
      setProgress('Error - using fallback');
    } finally {
      setIsLoading(false);
    }
  };

  async function generateInitialComponents(
    apiKey: string,
    prompt: string
  ): Promise<CanvasElement[]> {
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,
          'X-Title': 'AI Sketchpad',
        },
        body: JSON.stringify({
          model: 'openai/gpt-4o',
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: `Create a detailed diagram of "${prompt}" by breaking it down into multiple components positioned on the canvas. Respond with valid JSON only.`,
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `API error: ${response.statusText} - ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error('No content in API response');
    }

    const parsed = JSON.parse(content);

    if (!parsed.canvasElements || !Array.isArray(parsed.canvasElements)) {
      throw new Error(
        'Invalid response format - expected canvasElements array'
      );
    }

    return validateAndFixElements(parsed.canvasElements);
  }

  async function refineComponents(
    apiKey: string,
    originalPrompt: string,
    currentElements: CanvasElement[]
  ): Promise<CanvasElement[] | null> {
    try {
      const refinementPrompt = REFINEMENT_PROMPT.replace(
        '{originalPrompt}',
        originalPrompt
      ).replace(
        '{currentComponents}',
        JSON.stringify(currentElements, null, 2)
      );

      const response = await fetch(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': window.location.origin,
            'X-Title': 'AI Sketchpad',
          },
          body: JSON.stringify({
            model: 'openai/gpt-4o',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              {
                role: 'user',
                content: refinementPrompt + ' Respond with valid JSON only.',
              },
            ],
          }),
        }
      );

      if (!response.ok) return null;

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      if (!content) return null;

      const parsed = JSON.parse(content);

      if (!parsed.canvasElements || !Array.isArray(parsed.canvasElements)) {
        console.warn(
          'Invalid refinement response - missing canvasElements array'
        );
        return null;
      }

      return validateAndFixElements(parsed.canvasElements);
    } catch (err) {
      console.warn('⚠️ Component refinement error:', err);
      return null;
    }
  }

  // Helper function to validate and fix canvas elements
  function validateAndFixElements(elements: any[]): CanvasElement[] {
    return elements
      .filter((el) => {
        // Basic validation
        return (
          el &&
          typeof el === 'object' &&
          el.id &&
          el.position &&
          Array.isArray(el.elements) &&
          el.elements.length > 0
        );
      })
      .map((el) => {
        // Fix and normalize element
        const fixedEl: CanvasElement = {
          id: String(el.id),
          name: String(el.name || 'Unnamed Component'),
          description: String(el.description || ''),
          position: {
            x: Number(el.position.x) || 0,
            y: Number(el.position.y) || 0,
            width: Number(el.position.width) || 20,
            height: Number(el.position.height) || 20,
          },
          elements: el.elements.filter((svgEl: any) => {
            return (
              svgEl && typeof svgEl === 'object' && svgEl.type && svgEl.attrs
            );
          }),
        };

        // Ensure elements use white color for dark mode
        fixedEl.elements = fixedEl.elements.map((svgEl: any) => {
          const attrs = { ...svgEl.attrs };

          // Set stroke and fill to white if not specified or if they're dark colors
          if (!attrs.stroke || attrs.stroke === 'black') {
            attrs.stroke = 'white';
          }
          if (attrs.fill && attrs.fill === 'black') {
            attrs.fill = 'white';
          }

          return {
            ...svgEl,
            attrs,
          };
        });

        return fixedEl;
      });
  }

  return {
    generateDrawing,
    isLoading,
    error,
    canvasElements,
    progress,
    iteration,
  };
}
