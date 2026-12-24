import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import type { EditorTemasi } from '@shared/types'

export type CloudMonacoThemeId = 'cloud-dark' | 'cloud-light' | 'cloud-hc-dark' | 'cloud-hc-light'

let temalarKayitli = false

/** Kayıtlı `editorTheme` ayarını Cloud IDE'nin özel Monaco temasına eşler. */
export function monacoTemasi(editorTheme?: EditorTemasi | string): CloudMonacoThemeId {
  if (editorTheme === 'vs') return 'cloud-light'
  if (editorTheme === 'hc-black') return 'cloud-hc-dark'
  if (editorTheme === 'hc-light') return 'cloud-hc-light'
  return 'cloud-dark'
}

/**
 * Tek blok Radix Slate + Cloud Mavisi yüzey merdiveniyle birebir eşleşen
 * 4 özel Monaco temasını kaydeder. Mor/menekşe/indigo sözdizimi rengi kullanılmaz.
 */
export function monacoTemalariniKur(): void {
  if (temalarKayitli) return
  temalarKayitli = true

  monaco.editor.defineTheme('cloud-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'edeef0', background: '111316' },
      { token: 'comment', foreground: '6d7480', fontStyle: 'italic' },
      { token: 'comment.doc', foreground: '7c8491', fontStyle: 'italic' },
      { token: 'keyword', foreground: '75c7f0' },
      { token: 'keyword.control', foreground: '75c7f0' },
      { token: 'keyword.operator', foreground: '75c7f0' },
      { token: 'storage', foreground: '75c7f0' },
      { token: 'keyword.directive', foreground: 'ff977d' },
      { token: 'meta.preprocessor', foreground: 'ff977d' },
      { token: 'annotation', foreground: 'ff977d' },
      { token: 'tag', foreground: 'ff977d' },
      { token: 'string.include.identifier', foreground: 'ff977d' },
      { token: 'type', foreground: '4ccce6' },
      { token: 'type.identifier', foreground: '4ccce6' },
      { token: 'support.type', foreground: '4ccce6' },
      { token: 'string', foreground: '3dd6a4' },
      { token: 'string.quoted', foreground: '3dd6a4' },
      { token: 'string.escape', foreground: '7cc4f0' },
      { token: 'string.key.json', foreground: '75c7f0' },
      { token: 'number', foreground: 'ffa057' },
      { token: 'number.hex', foreground: 'ffa057' },
      { token: 'number.float', foreground: 'ffa057' },
      { token: 'constant', foreground: 'ffa057' },
      { token: 'variable.predefined', foreground: '7cc4f0' },
      { token: 'delimiter', foreground: '9ba1aa' },
      { token: 'operator', foreground: '9ba1aa' },
      { token: 'identifier', foreground: 'edeef0' }
    ],
    colors: {
      focusBorder: '#0e7fc4',
      foreground: '#edeef0',
      'editor.background': '#111316',
      'editor.foreground': '#edeef0',
      'editor.lineHighlightBackground': '#181b20',
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#0e7fc442',
      'editor.inactiveSelectionBackground': '#0e7fc424',
      'editor.selectionHighlightBackground': '#7cc4f01c',
      'editor.wordHighlightBackground': '#7cc4f018',
      'editor.wordHighlightStrongBackground': '#0e7fc42a',
      'editor.findMatchBackground': '#f0b44a42',
      'editor.findMatchHighlightBackground': '#f0b44a24',
      'editor.rangeHighlightBackground': '#0e7fc414',
      'editorCursor.foreground': '#7cc4f0',
      'editorGutter.background': '#111316',
      'editorLineNumber.foreground': '#5a616d',
      'editorLineNumber.activeForeground': '#d2d6dc',
      'editorIndentGuide.background1': '#ffffff0f',
      'editorIndentGuide.activeBackground1': '#7cc4f045',
      'editorWhitespace.foreground': '#ffffff14',
      'editorBracketMatch.background': '#0e7fc426',
      'editorBracketMatch.border': '#7cc4f066',
      'editorBracketHighlight.foreground1': '#75c7f0',
      'editorBracketHighlight.foreground2': '#3dd6a4',
      'editorBracketHighlight.foreground3': '#ffa057',
      'editorBracketHighlight.foreground4': '#4ccce6',
      'editorBracketHighlight.unexpectedBracket.foreground': '#f06a6a',
      'editorOverviewRuler.border': '#00000000',
      'editorOverviewRuler.errorForeground': '#f06a6a',
      'editorOverviewRuler.warningForeground': '#f0b44a',
      'editorOverviewRuler.infoForeground': '#7cc4f0',
      'editorError.foreground': '#f06a6a',
      'editorWarning.foreground': '#f0b44a',
      'editorInfo.foreground': '#7cc4f0',
      'minimap.background': '#111316',
      'minimap.selectionHighlight': '#0e7fc466',
      'minimap.findMatchHighlight': '#f0b44a88',
      'minimap.errorHighlight': '#f06a6a',
      'minimap.warningHighlight': '#f0b44a',
      'minimapSlider.background': '#ffffff12',
      'minimapSlider.hoverBackground': '#ffffff20',
      'minimapSlider.activeBackground': '#7cc4f02e',
      'scrollbar.shadow': '#00000040',
      'scrollbarSlider.background': '#ffffff1c',
      'scrollbarSlider.hoverBackground': '#ffffff30',
      'scrollbarSlider.activeBackground': '#7cc4f044',
      'editorWidget.background': '#22252b',
      'editorWidget.foreground': '#edeef0',
      'editorWidget.border': '#ffffff24',
      'editorSuggestWidget.background': '#22252b',
      'editorSuggestWidget.border': '#ffffff24',
      'editorSuggestWidget.foreground': '#edeef0',
      'editorSuggestWidget.selectedBackground': '#0e7fc42e',
      'editorSuggestWidget.highlightForeground': '#7cc4f0',
      'editorSuggestWidget.focusHighlightForeground': '#7cc4f0',
      'editorHoverWidget.background': '#22252b',
      'editorHoverWidget.border': '#ffffff24',
      'editorHoverWidget.foreground': '#edeef0',
      'editorStickyScroll.background': '#111316',
      'editorStickyScrollHover.background': '#181b20',
      'input.background': '#0d0f12',
      'input.foreground': '#edeef0',
      'input.border': '#ffffff24',
      'input.placeholderForeground': '#858b96',
      'dropdown.background': '#22252b',
      'dropdown.border': '#ffffff24',
      'list.activeSelectionBackground': '#0e7fc430',
      'list.hoverBackground': '#ffffff0e',
      'list.highlightForeground': '#7cc4f0'
    }
  })

  monaco.editor.defineTheme('cloud-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: '1c2024', background: 'fcfcfd' },
      { token: 'comment', foreground: '6e737d', fontStyle: 'italic' },
      { token: 'comment.doc', foreground: '5c6169', fontStyle: 'italic' },
      { token: 'keyword', foreground: '0d74ce' },
      { token: 'keyword.control', foreground: '0d74ce' },
      { token: 'storage', foreground: '0d74ce' },
      { token: 'keyword.directive', foreground: 'c93818' },
      { token: 'meta.preprocessor', foreground: 'c93818' },
      { token: 'annotation', foreground: 'c93818' },
      { token: 'string.include.identifier', foreground: 'c93818' },
      { token: 'type', foreground: '107d98' },
      { token: 'type.identifier', foreground: '107d98' },
      { token: 'support.type', foreground: '107d98' },
      { token: 'string', foreground: '1b7f62' },
      { token: 'string.quoted', foreground: '1b7f62' },
      { token: 'string.escape', foreground: '0a639c' },
      { token: 'number', foreground: 'c85400' },
      { token: 'number.hex', foreground: 'c85400' },
      { token: 'number.float', foreground: 'c85400' },
      { token: 'constant', foreground: 'c85400' },
      { token: 'variable.predefined', foreground: '0a639c' },
      { token: 'delimiter', foreground: '5c6169' },
      { token: 'operator', foreground: '5c6169' },
      { token: 'identifier', foreground: '1c2024' }
    ],
    colors: {
      focusBorder: '#0e7fc4',
      foreground: '#1c2024',
      'editor.background': '#fcfcfd',
      'editor.foreground': '#1c2024',
      'editor.lineHighlightBackground': '#f1f3f6',
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#0e7fc426',
      'editor.inactiveSelectionBackground': '#0e7fc416',
      'editor.selectionHighlightBackground': '#0e7fc414',
      'editor.wordHighlightBackground': '#0e7fc414',
      'editor.findMatchBackground': '#f0b44a44',
      'editor.findMatchHighlightBackground': '#f0b44a24',
      'editorCursor.foreground': '#0e7fc4',
      'editorGutter.background': '#fcfcfd',
      'editorLineNumber.foreground': '#8a9099',
      'editorLineNumber.activeForeground': '#1c2024',
      'editorIndentGuide.background1': '#1c202412',
      'editorIndentGuide.activeBackground1': '#0e7fc448',
      'editorBracketMatch.background': '#0e7fc41a',
      'editorBracketMatch.border': '#0e7fc455',
      'editorBracketHighlight.foreground1': '#0d74ce',
      'editorBracketHighlight.foreground2': '#1b7f62',
      'editorBracketHighlight.foreground3': '#c85400',
      'editorBracketHighlight.foreground4': '#107d98',
      'editorOverviewRuler.border': '#00000000',
      'minimap.background': '#fcfcfd',
      'minimapSlider.background': '#1c202412',
      'minimapSlider.hoverBackground': '#1c202422',
      'minimapSlider.activeBackground': '#0e7fc430',
      'scrollbar.shadow': '#1c202414',
      'scrollbarSlider.background': '#1c202422',
      'scrollbarSlider.hoverBackground': '#1c202438',
      'scrollbarSlider.activeBackground': '#0e7fc448',
      'editorWidget.background': '#ffffff',
      'editorWidget.foreground': '#1c2024',
      'editorWidget.border': '#1c202424',
      'editorSuggestWidget.background': '#ffffff',
      'editorSuggestWidget.border': '#1c202424',
      'editorSuggestWidget.selectedBackground': '#0e7fc418',
      'editorSuggestWidget.highlightForeground': '#0a639c',
      'editorHoverWidget.background': '#ffffff',
      'editorHoverWidget.border': '#1c202424',
      'input.background': '#eceef2',
      'input.foreground': '#1c2024',
      'input.border': '#1c202424',
      'list.activeSelectionBackground': '#0e7fc418',
      'list.hoverBackground': '#1c20240e',
      'list.highlightForeground': '#0a639c'
    }
  })

  monaco.editor.defineTheme('cloud-hc-dark', {
    base: 'hc-black',
    inherit: true,
    rules: [
      { token: 'comment', foreground: 'b8c4d0', fontStyle: 'italic' },
      { token: 'keyword', foreground: '8cd4ff' },
      { token: 'keyword.directive', foreground: 'ffad99' },
      { token: 'type', foreground: '70e0f5' },
      { token: 'string', foreground: '5cf29c' },
      { token: 'number', foreground: 'ffd166' }
    ],
    colors: {
      focusBorder: '#8cd4ff',
      'editor.background': '#000000',
      'editorGutter.background': '#000000',
      'minimap.background': '#000000',
      'editorCursor.foreground': '#8cd4ff',
      'editor.lineHighlightBackground': '#11161d',
      'editorLineNumber.activeForeground': '#ffffff',
      'editorWidget.background': '#0f1012',
      'editorWidget.border': '#ffffffaa'
    }
  })

  monaco.editor.defineTheme('cloud-hc-light', {
    base: 'hc-light',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '2f363d', fontStyle: 'italic' },
      { token: 'keyword', foreground: '004c7a' },
      { token: 'keyword.directive', foreground: 'a61414' },
      { token: 'type', foreground: '006175' },
      { token: 'string', foreground: '0d6832' },
      { token: 'number', foreground: '8a4300' }
    ],
    colors: {
      focusBorder: '#005f99',
      'editor.background': '#ffffff',
      'editorGutter.background': '#ffffff',
      'minimap.background': '#ffffff',
      'editorCursor.foreground': '#005f99',
      'editor.lineHighlightBackground': '#edf2f7',
      'editorLineNumber.activeForeground': '#000000',
      'editorWidget.background': '#ffffff',
      'editorWidget.border': '#000000aa'
    }
  })
}
