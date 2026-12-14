import { useCallback, useEffect, useRef, useState } from 'react';
import type { GadgetPost } from '../types/marketplace';

export interface AiChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

export function useShapesAi(isViewingAi: boolean) {
  const [turns, setTurns] = useState<AiChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasUnreadAi, setHasUnreadAi] = useState(false);

  const isViewingAiRef = useRef(isViewingAi);

  useEffect(() => {
    isViewingAiRef.current = isViewingAi;
    if (isViewingAi) {
      setHasUnreadAi(false);
    }
  }, [isViewingAi]);

  const markAiRead = useCallback(() => {
    setHasUnreadAi(false);
  }, []);

  const sendPrompt = useCallback(
    async (promptText: string, posts: GadgetPost[]) => {
      const clean = promptText.trim();
      if (!clean || loading) return;

      const userTurn: AiChatTurn = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: clean,
      };

      const historyPayload = turns
        .filter((t) => !t.isError)
        .slice(-8)
        .map((t) => ({ role: t.role, text: t.text }));

      setTurns((prev) => [...prev, userTurn]);
      setLoading(true);

      try {
        const activeCatalog = posts.map((p) => ({
          title: p.title,
          category: p.subcategory ? `${p.category} · ${p.subcategory}` : p.category,
          condition: p.condition,
          price: p.price,
          visibility: p.visibility,
        }));

        const res = await fetch('/api/ai/concierge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            history: historyPayload,
            activeCatalog,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          error?: string;
        };

        if (!res.ok || !data.reply) {
          setTurns((prev) => [
            ...prev,
            {
              id: `e_${Date.now()}`,
              role: 'assistant',
              text:
                data.error ||
                'Shapes AI could not complete that request right now. Please try again shortly.',
              isError: true,
            },
          ]);
        } else {
          setTurns((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              text: data.reply || '',
            },
          ]);
          if (!isViewingAiRef.current) {
            setHasUnreadAi(true);
          }
        }
      } catch {
        setTurns((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: 'Network error contacting Shapes AI. Check your connection and try again.',
            isError: true,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, turns],
  );

  const clearChat = useCallback(() => {
    setTurns([]);
  }, []);

  return {
    turns,
    loading,
    hasUnreadAi,
    sendPrompt,
    markAiRead,
    clearChat,
  };
}
