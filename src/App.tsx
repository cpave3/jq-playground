import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { json } from "@codemirror/lang-json";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { basicSetup } from "codemirror";

interface ExecutionResult {
  success: boolean;
  output: string;
  error: string | null;
  execution_time_ms: number;
}

function App() {
  const [mode, setMode] = useState<'jq' | 'yq'>('jq');
  const [expression, setExpression] = useState('.');
  const [payload, setPayload] = useState('{"name": "John", "age": 30, "city": "New York"}');
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [binaryStatus, setBinaryStatus] = useState<ExecutionResult | null>(null);
  
  const expressionRef = useRef<HTMLDivElement>(null);
  const payloadRef = useRef<HTMLDivElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  
  const [expressionEditor, setExpressionEditor] = useState<EditorView | null>(null);
  const [payloadEditor, setPayloadEditor] = useState<EditorView | null>(null);
  const [outputEditor, setOutputEditor] = useState<EditorView | null>(null);

  useEffect(() => {
    checkBinaries();
  }, []);

  useEffect(() => {
    if (expressionRef.current && !expressionEditor) {
      const state = EditorState.create({
        doc: expression,
        extensions: [
          basicSetup,
          javascript(),
          oneDark,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const newValue = update.state.doc.toString();
              console.log('Expression changed:', newValue);
              setExpression(newValue);
            }
          })
        ]
      });
      const view = new EditorView({
        state,
        parent: expressionRef.current
      });
      setExpressionEditor(view);
    }
  }, [expressionRef.current, expressionEditor]);

  useEffect(() => {
    if (payloadRef.current && !payloadEditor) {
      const state = EditorState.create({
        doc: payload,
        extensions: [
          basicSetup,
          json(),
          oneDark,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const newValue = update.state.doc.toString();
              console.log('Payload changed:', newValue);
              setPayload(newValue);
            }
          })
        ]
      });
      const view = new EditorView({
        state,
        parent: payloadRef.current
      });
      setPayloadEditor(view);
    }
  }, [payloadRef.current, payloadEditor]);

  useEffect(() => {
    if (outputRef.current && !outputEditor) {
      const state = EditorState.create({
        doc: '',
        extensions: [
          basicSetup,
          json(),
          oneDark,
          EditorState.readOnly.of(true)
        ]
      });
      const view = new EditorView({
        state,
        parent: outputRef.current
      });
      setOutputEditor(view);
    }
  }, [outputRef.current, outputEditor]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      executeExpression();
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [expression, payload, mode]);

  const checkBinaries = async () => {
    try {
      const result = await invoke<ExecutionResult>('check_binaries');
      setBinaryStatus(result);
    } catch (error) {
      setBinaryStatus({
        success: false,
        output: '',
        error: `Failed to check binaries: ${error}`,
        execution_time_ms: 0
      });
    }
  };

  const executeExpression = async () => {
    if (!expression.trim() || !payload.trim()) {
      console.log('Skipping execution - empty expression or payload');
      return;
    }

    console.log(`Executing ${mode} expression:`, expression, 'with payload:', payload);

    try {
      let result: ExecutionResult;
      if (mode === 'jq') {
        result = await invoke<ExecutionResult>('execute_jq', {
          expression,
          payload
        });
      } else {
        result = await invoke<ExecutionResult>('execute_yq', {
          expression,
          payload,
          outputFormat: 'json'
        });
      }
      
      console.log('Execution result:', result);
      setResult(result);
      
      if (outputEditor) {
        outputEditor.dispatch({
          changes: {
            from: 0,
            to: outputEditor.state.doc.length,
            insert: result.success ? result.output : (result.error || 'Unknown error')
          }
        });
      }
    } catch (error) {
      console.error('Execution error:', error);
      const errorResult: ExecutionResult = {
        success: false,
        output: '',
        error: `Failed to execute ${mode}: ${error}`,
        execution_time_ms: 0
      };
      setResult(errorResult);
      
      if (outputEditor) {
        outputEditor.dispatch({
          changes: {
            from: 0,
            to: outputEditor.state.doc.length,
            insert: errorResult.error || 'Unknown error'
          }
        });
      }
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1>jq/yq Playground</h1>
          <div className="mode-toggle">
            <button 
              className={mode === 'jq' ? 'active' : ''} 
              onClick={() => setMode('jq')}
            >
              jq
            </button>
            <button 
              className={mode === 'yq' ? 'active' : ''} 
              onClick={() => setMode('yq')}
            >
              yq
            </button>
          </div>
        </div>
        <div className="header-right">
          <button onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? '◀' : '▶'} Cheatsheet
          </button>
          <div className="status">
            {binaryStatus && (
              <span className={binaryStatus.success ? 'status-ok' : 'status-error'}>
                {binaryStatus.success ? '✓' : '✗'} Binaries
              </span>
            )}
            {result && (
              <span className={result.success ? 'status-ok' : 'status-error'}>
                {result.execution_time_ms}ms
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="main-container">
        {sidebarOpen && (
          <aside className="sidebar">
            <div className="sidebar-content">
              <h3>{mode.toUpperCase()} Cheatsheet</h3>
              {mode === 'jq' ? (
                <div className="cheatsheet">
                  <div className="section">
                    <h4>Basic Selectors</h4>
                    <code>.</code> - Identity (return input unchanged)<br/>
                    <code>.foo</code> - Get field "foo"<br/>
                    <code>.foo.bar</code> - Get nested field<br/>
                    <code>.[0]</code> - Get first array element<br/>
                    <code>.[1:3]</code> - Array slice
                  </div>
                  <div className="section">
                    <h4>Navigation & Root Access</h4>
                    <code>.</code> - Current input (whole object at root)<br/>
                    <code>.foo, .</code> - Get field and whole object<br/>
                    <code>. as $orig | .foo | $orig</code> - Save root for later<br/>
                    <code>.. | objects | select(has("key"))</code> - Find objects with key<br/>
                    <code>[.foo, .bar]</code> - Collect multiple values in array
                  </div>
                  <div className="section">
                    <h4>Array Operations</h4>
                    <code>.[]</code> - Iterate over array<br/>
                    <code>length</code> - Get array/object length<br/>
                    <code>map(.foo)</code> - Transform each element<br/>
                    <code>select(.foo &gt; 5)</code> - Filter elements
                  </div>
                  <div className="section">
                    <h4>Object Operations</h4>
                    <code>keys</code> - Get object keys<br/>
                    <code>values</code> - Get object values<br/>
                    <code>{"{ foo: .bar }"}</code> - Create new object<br/>
                    <code>del(.foo)</code> - Delete field
                  </div>
                </div>
              ) : (
                <div className="cheatsheet">
                  <div className="section">
                    <h4>Basic Selectors</h4>
                    <code>.</code> - Root document<br/>
                    <code>.foo</code> - Get field "foo"<br/>
                    <code>.foo.bar</code> - Get nested field<br/>
                    <code>.[0]</code> - Get first array element<br/>
                    <code>.[1:3]</code> - Array slice
                  </div>
                  <div className="section">
                    <h4>Navigation & Root Access</h4>
                    <code>.</code> - Current input (whole object at root)<br/>
                    <code>.foo, .</code> - Get field and whole object<br/>
                    <code>. as $orig | .foo | $orig</code> - Save root for later<br/>
                    <code>.. | objects | select(has("key"))</code> - Find objects with key<br/>
                    <code>[.foo, .bar]</code> - Collect multiple values in array
                  </div>
                  <div className="section">
                    <h4>Array Operations</h4>
                    <code>.[]</code> - All array elements<br/>
                    <code>length</code> - Get length<br/>
                    <code>.foo | length</code> - Pipe operations<br/>
                    <code>select(.foo &gt; 5)</code> - Filter elements
                  </div>
                  <div className="section">
                    <h4>YAML Specific</h4>
                    <code>... comments</code> - Preserve comments<br/>
                    <code>.foo = &quot;new&quot;</code> - Update value<br/>
                    <code>.foo |= . + &quot;suffix&quot;</code> - Update with operation
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        <main className="content">
          <div className="expression-bar">
            <label htmlFor="expression">Expression:</label>
            <div className="expression-editor" ref={expressionRef}></div>
          </div>

          <div className="editor-container">
            <div className="editor-panel">
              <div className="panel-header">
                <span>Input ({mode === 'jq' ? 'JSON' : 'YAML/JSON'})</span>
              </div>
              <div className="editor" ref={payloadRef}></div>
            </div>

            <div className="editor-panel">
              <div className="panel-header">
                <span>Output</span>
                {result && !result.success && (
                  <span className="error-indicator">Error: {result.error}</span>
                )}
              </div>
              <div className="editor" ref={outputRef}></div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
