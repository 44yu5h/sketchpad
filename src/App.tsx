import { useState } from 'react';
import { Sketchpad } from './components/Sketchpad';
import { useDrawingAI } from './hooks/useDrawingAI';
import './App.css';

function App() {
  const [prompt, setPrompt] = useState('');
  const {
    generateDrawing,
    isLoading,
    error,
    canvasElements,
    progress,
    iteration,
  } = useDrawingAI();

  const handleDraw = async () => {
    if (!prompt.trim()) return;
    await generateDrawing(prompt);
  };

  const handleClear = () => {
    setPrompt('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleDraw();
    }
  };

  return (
    <div className='app'>
      <header className='app-header'>
        <h1>🎨 AI Sketchpad</h1>
        <p>Transform text into component-based vector diagrams</p>
      </header>

      <main className='app-main'>
        <div className='input-section'>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Describe what you want to draw... (e.g., 'Draw a freehand graph showing exponential growth' or 'Sketch a battery connected to a bulb')"
            rows={4}
            disabled={isLoading}
          />

          <button
            onClick={handleDraw}
            disabled={isLoading || !prompt.trim()}
            className='draw-button'
          >
            {isLoading ? 'Generating...' : 'Draw'}
          </button>

          {isLoading && (
            <div className='progress-indicator'>
              <div className='progress-bar'>
                <div
                  className='progress-fill'
                  style={{ width: `${Math.min((iteration / 6) * 100, 100)}%` }}
                ></div>
              </div>
              <p className='progress-text'>{progress}</p>
              {iteration > 0 && (
                <p className='progress-subtext'>
                  Step {iteration} of 6 • Using vision AI to analyze and improve
                </p>
              )}
            </div>
          )}

          {error && <div className='error-message'>⚠️ {error}</div>}
        </div>

        <Sketchpad canvasElements={canvasElements} onClear={handleClear} />

        {canvasElements.length === 0 && !isLoading && (
          <div className='empty-state'>
            <p>
              Enter a prompt above and click "Draw" to create a component-based
              diagram
            </p>
            <p className='hint'>
              💡 Try: "Draw a circuit with battery, switch, and bulb" or "Create
              a water cycle diagram"
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
