/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GIFTS_API_URL?: string;
  /** 'claude' (default): recommendations via our API + Claude Haiku. 'local': the old rule-based engine. */
  readonly VITE_RECOMMENDER?: 'claude' | 'local';
}
