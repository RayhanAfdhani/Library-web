export type GroqRole = 'system' | 'user' | 'assistant';

export interface GroqMessage {
  role: GroqRole;
  content: string;
}

export interface GroqChatOptions {
  /** 0 = konsisten, 1 = kreatif. Default 0.2 (cocok untuk mengisi data buku). */
  temperature?: number;
  /**
   * Batas panjang jawaban (token). Default 1024; untuk model reasoning (gpt-oss) default 4096
   * karena token "berpikir" ikut memakan jatah ini.
   */
  maxTokens?: number;
  /** Hanya untuk model gpt-oss: seberapa lama model berpikir. Default 'low' (cepat & hemat). */
  reasoningEffort?: 'low' | 'medium' | 'high';
  /** true = minta Groq menjawab JSON valid (JSON mode). Prompt WAJIB menyebut kata "JSON". */
  json?: boolean;
  /** Menimpa GROQ_MODEL untuk satu panggilan. */
  model?: string;
}
