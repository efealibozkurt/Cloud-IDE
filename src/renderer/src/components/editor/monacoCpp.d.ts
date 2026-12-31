// Monaco'nun C++ dil tanımı tür bildirimi olmadan dağıtılır
declare module 'monaco-editor/esm/vs/basic-languages/cpp/cpp' {
  import type { languages } from 'monaco-editor/esm/vs/editor/editor.api'
  export const conf: languages.LanguageConfiguration
  export const language: languages.IMonarchLanguage & { tokenizer: Record<string, unknown[]> }
}
