import { useCallback, useEffect, useRef, useState } from 'react';
import type { CurrencyCode, GadgetPost } from '../types/marketplace';

export interface SuggestedGadgetRequest {
  modelTitle: string;
  category: string;
  storage: string;
  condition: string;
  budget: number;
  currency: CurrencyCode;
  deliveryCity: string;
  notes?: string;
}

export interface AiChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  suggestedRequest?: SuggestedGadgetRequest;
  submittedRequestId?: string;
}

function parseGadgetRequestMarker(rawReply: string): {
  cleanText: string;
  suggestedRequest?: SuggestedGadgetRequest;
} {
  const markerRegex = /\[\[GADGET_REQUEST:(\{[\s\S]*?\})\]\]/;
  const match = rawReply.match(markerRegex);
  if (!match) return { cleanText: rawReply };

  const cleanText = rawReply.replace(markerRegex, '').trim();
  try {
    const parsed = JSON.parse(match[1]) as Partial<SuggestedGadgetRequest>;
    const budget = Number(parsed.budget);
    if (
      typeof parsed.modelTitle === 'string' &&
      parsed.modelTitle.trim().length >= 2 &&
      typeof parsed.storage === 'string' &&
      parsed.storage.trim().length >= 1 &&
      typeof parsed.condition === 'string' &&
      parsed.condition.trim().length >= 2 &&
      typeof parsed.deliveryCity === 'string' &&
      parsed.deliveryCity.trim().length >= 2 &&
      Number.isFinite(budget) &&
      budget > 0
    ) {
      return {
        cleanText: cleanText || 'Here is your gadget request ready to send to verified merchants.',
        suggestedRequest: {
          modelTitle: parsed.modelTitle.trim().slice(0, 120),
          category: String(parsed.category || 'iPhones').trim().slice(0, 40),
          storage: parsed.storage.trim().slice(0, 40),
          condition: parsed.condition.trim().slice(0, 40),
          budget,
          currency: parsed.currency === 'USD' ? 'USD' : 'NGN',
          deliveryCity: parsed.deliveryCity.trim().slice(0, 100),
          notes: typeof parsed.notes === 'string' ? parsed.notes.trim().slice(0, 400) : '',
        },
      };
    }
  } catch {
    // Ignore malformed marker JSON safely
  }
  return { cleanText: cleanText || rawReply };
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

  const markSuggestionSubmitted = useCallback((turnId: string, requestId: string) => {
    setTurns((prev) =>
      prev.map((t) => (t.id === turnId ? { ...t, submittedRequestId: requestId } : t)),
    );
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
          const { cleanText, suggestedRequest } = parseGadgetRequestMarker(data.reply);
          setTurns((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              text: cleanText,
              suggestedRequest,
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
    markSuggestionSubmitted,
    clearChat,
  };
}
