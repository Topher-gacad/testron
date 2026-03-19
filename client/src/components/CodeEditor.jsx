/**
 * Monaco-based code editor component.
 * Provides VS Code-quality editing with syntax highlighting,
 * autocomplete for Playwright APIs, and keyboard shortcuts.
 */

import { useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';

// Playwright page API completions for IntelliSense
const PLAYWRIGHT_COMPLETIONS = [
  { label: 'page.goto', insertText: "page.goto('${1:url}')", detail: 'Navigate to URL' },
  { label: 'page.click', insertText: "page.click('${1:selector}')", detail: 'Click an element' },
  { label: 'page.locator', insertText: "page.locator('${1:selector}')", detail: 'Create a locator' },
  { label: '.fill', insertText: ".fill('${1:value}')", detail: 'Fill input with value' },
  { label: '.click()', insertText: '.click()', detail: 'Click the element' },
  { label: '.textContent()', insertText: '.textContent()', detail: 'Get text content' },
  { label: '.innerText()', insertText: '.innerText()', detail: 'Get inner text' },
  { label: '.inputValue()', insertText: '.inputValue()', detail: 'Get input value' },
  { label: '.isVisible()', insertText: '.isVisible()', detail: 'Check if visible' },
  { label: '.isEnabled()', insertText: '.isEnabled()', detail: 'Check if enabled' },
  { label: '.waitFor()', insertText: '.waitFor()', detail: 'Wait for element' },
  { label: '.hover()', insertText: '.hover()', detail: 'Hover over element' },
  { label: '.count()', insertText: '.count()', detail: 'Count matching elements' },
  { label: '.first()', insertText: '.first()', detail: 'First matching element' },
  { label: '.last()', insertText: '.last()', detail: 'Last matching element' },
  { label: '.nth', insertText: '.nth(${1:index})', detail: 'Nth matching element' },
  { label: '.check()', insertText: '.check()', detail: 'Check a checkbox' },
  { label: '.uncheck()', insertText: '.uncheck()', detail: 'Uncheck a checkbox' },
  { label: '.selectOption', insertText: ".selectOption('${1:value}')", detail: 'Select dropdown option' },
  { label: '.screenshot', insertText: ".screenshot({ path: '${1:screenshot.png}' })", detail: 'Take screenshot' },
  { label: 'page.waitForURL', insertText: "page.waitForURL('${1:url}')", detail: 'Wait for navigation' },
  { label: 'page.waitForSelector', insertText: "page.waitForSelector('${1:selector}')", detail: 'Wait for selector' },
  { label: 'page.waitForTimeout', insertText: 'page.waitForTimeout(${1:1000})', detail: 'Wait for ms' },
  { label: 'page.title()', insertText: 'page.title()', detail: 'Get page title' },
  { label: 'page.url()', insertText: 'page.url()', detail: 'Get current URL' },
  { label: 'page.reload()', insertText: 'page.reload()', detail: 'Reload page' },
  { label: 'page.goBack()', insertText: 'page.goBack()', detail: 'Go back' },
  { label: 'page.keyboard.press', insertText: "page.keyboard.press('${1:Enter}')", detail: 'Press a key' },
  { label: 'page.keyboard.type', insertText: "page.keyboard.type('${1:text}')", detail: 'Type text' },
  { label: 'page.screenshot', insertText: "page.screenshot({ path: '${1:screenshot.png}' })", detail: 'Page screenshot' },
  { label: 'page.getByRole', insertText: "page.getByRole('${1:button}', { name: '${2:text}' })", detail: 'Find by ARIA role' },
  { label: 'page.getByText', insertText: "page.getByText('${1:text}')", detail: 'Find by text content' },
  { label: 'page.getByLabel', insertText: "page.getByLabel('${1:label}')", detail: 'Find by label' },
  { label: 'page.getByPlaceholder', insertText: "page.getByPlaceholder('${1:placeholder}')", detail: 'Find by placeholder' },
  { label: 'page.getByTestId', insertText: "page.getByTestId('${1:testId}')", detail: 'Find by data-testid' },
  { label: 'assert.equal', insertText: "assert.equal(${1:actual}, ${2:expected}, '${3:message}')", detail: 'Assert equality' },
  { label: 'assert.truthy', insertText: "assert.truthy(${1:value}, '${2:message}')", detail: 'Assert truthy' },
  { label: 'assert.contains', insertText: "assert.contains(${1:text}, '${2:needle}', '${3:message}')", detail: 'Assert contains' },
  { label: 'addStep', insertText: "addStep('${1|info,success,error,warning|}', '${2:message}')", detail: 'Log a test step' },
];

export default function CodeEditor({ value, onChange, onRun, readOnly = false }) {
  const editorRef = useRef(null);

  const handleMount = useCallback((editor, monaco) => {
    editorRef.current = editor;

    // Register Playwright completions
    monaco.languages.registerCompletionItemProvider('javascript', {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };

        return {
          suggestions: PLAYWRIGHT_COMPLETIONS.map((item) => ({
            label: item.label,
            kind: monaco.languages.CompletionItemKind.Method,
            insertText: item.insertText,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: item.detail,
            range,
          })),
        };
      },
    });

    // Ctrl+Enter to run
    editor.addAction({
      id: 'run-test',
      label: 'Run Test',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => {
        if (onRun) onRun();
      },
    });

    // Focus the editor
    editor.focus();
  }, [onRun]);

  return (
    <Editor
      height="100%"
      language="javascript"
      theme="vs-dark"
      value={value}
      onChange={onChange}
      onMount={handleMount}
      options={{
        minimap: { enabled: false },
        fontSize: 13,
        lineHeight: 22,
        padding: { top: 12, bottom: 12 },
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        tabSize: 2,
        automaticLayout: true,
        readOnly,
        renderLineHighlight: 'line',
        cursorBlinking: 'smooth',
        smoothScrolling: true,
        bracketPairColorization: { enabled: true },
        suggest: {
          showMethods: true,
          showFunctions: true,
          showSnippets: true,
          preview: true,
        },
        scrollbar: {
          verticalScrollbarSize: 6,
          horizontalScrollbarSize: 6,
        },
      }}
    />
  );
}
