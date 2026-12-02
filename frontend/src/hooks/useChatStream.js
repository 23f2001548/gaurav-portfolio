import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, chatStreamUrl, throwForStatus } from "../api.js";
import { createSSEParser } from "../lib/sse.js";

const TRUNCATED_MESSAGE = "The connection dropped before the answer finished.";

const NO_BODY_MESSAGE = "The server replied without an answer stream.";
const MISPLACED_MESSAGE = "The conversation changed while the answer was arriving.";

const isEmptyAssistant = (m) => m.role === "assistant" && !m.content;

/**
 * Streams a chat answer from POST /api/chat.
 *
 * messages: [{ role, content, incomplete? }]. `incomplete: true` marks an
 *   assistant message whose answer was cut short (error event, dropped
 *   connection). Its text is real and kept; the flag is how the UI avoids
 *   presenting it as a finished answer.
 * status:   idle | thinking | speaking | error
 * error:    null, or { kind, status?, message, detail? } where kind is
 *   "http"      the request was refused before any stream (status: 503 no LLM
 *               key yet, 429 rate limited, 422/413 input too large, 0 network)
 *   "stream"    the server sent an error event mid-answer
 *   "truncated" the stream ended or broke without [DONE]
 *
 * setMessages is the seam for a later "regenerate": the caller rewinds the
 * history, then calls send() again. It updates the same synchronous ref
 * send() reads, so `setMessages(...); send(...)` in one tick sees the rewind.
 */
export function useChatStream() {
  const [messages, setMessagesState] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const messagesRef = useRef([]);
  const controllerRef = useRef(null);

  const setMessages = useCallback((next) => {
    const value = typeof next === "function" ? next(messagesRef.current) : next;
    messagesRef.current = value;
    setMessagesState(value);
  }, []);

  // Close out the assistant message at the end of the list: an answer with no
  // text is removed (nothing worth showing); one with text is kept and,
  // when `incomplete`, flagged as cut short.
  const settleAssistant = useCallback(
    (incomplete) => {
      setMessages((list) => {
        const lastMsg = list[list.length - 1];
        if (!lastMsg || lastMsg.role !== "assistant") return list;
        if (!lastMsg.content) return list.slice(0, -1);
        if (!incomplete) return list;
        return [...list.slice(0, -1), { ...lastMsg, incomplete: true }];
      });
    },
    [setMessages],
  );

  const stop = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controllerRef.current = null;
    controller.abort();
    settleAssistant(false);
    setStatus("idle");
  }, [settleAssistant]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    },
    [],
  );

  const send = useCallback(
    async (text, { jobDescription } = {}) => {
      // A newer question supersedes an in-flight one; two live streams would
      // interleave their tokens into the same list.
      if (controllerRef.current) {
        controllerRef.current.abort();
        // The visitor saw this partial answer, so it stays (and is sent back
        // as history) but is flagged: it never finished.
        settleAssistant(true);
      }
      const controller = new AbortController();
      controllerRef.current = controller;
      const live = () => controllerRef.current === controller;

      const history = [
        ...messagesRef.current.filter((m) => !isEmptyAssistant(m)),
        { role: "user", content: text },
      ];
      const request = history.map(({ role, content }) => ({ role, content }));
      setMessages([...history, { role: "assistant", content: "" }]);
      setError(null);
      setStatus("thinking");

      // Ends this stream with an error; the text received so far is kept.
      const fail = (err) => {
        controllerRef.current = null;
        settleAssistant(true);
        setError(err);
        setStatus("error");
      };

      const body = { messages: request };
      if (jobDescription) body.job_description = jobDescription;

      let res;
      try {
        res = await fetch(chatStreamUrl(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        await throwForStatus(res);
      } catch (err) {
        if (!live()) return;
        const apiErr = err instanceof ApiError ? err : new ApiError(0, err?.message || "Network error");
        fail({ kind: "http", status: apiErr.status, message: apiErr.message, detail: apiErr.detail });
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        if (live()) fail({ kind: "stream", message: NO_BODY_MESSAGE });
        return;
      }

      const decoder = new TextDecoder();
      const parser = createSSEParser();
      let sawDone = false;
      let streamError = null;
      let speaking = false;
      let misplaced = false;

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (!live()) return;
          if (done) break;
          for (const event of parser.push(decoder.decode(value, { stream: true }))) {
            if (event.type === "token") {
              if (messagesRef.current.at(-1)?.role !== "assistant") {
                misplaced = true;
                break;
              }
              if (!speaking) {
                speaking = true;
                setStatus("speaking");
              }
              setMessages((list) => {
                const lastMsg = list[list.length - 1];
                return [...list.slice(0, -1), { ...lastMsg, content: lastMsg.content + event.value }];
              });
            } else if (event.type === "error") {
              streamError = event.value;
            } else if (event.type === "done") {
              sawDone = true;
            }
          }
          // Do not wait for the server to close the connection: a proxy that
          // holds it open must not leave the status stuck on "speaking".
          if (misplaced || sawDone) break;
        }
      } catch {
        if (!live()) return;
        // The connection broke mid-answer; handled below like any early end.
      } finally {
        reader.cancel().catch(() => {});
        try {
          reader.releaseLock();
        } catch {
          /* a read was still pending; the cancel above settles it */
        }
      }

      if (!live()) return;
      if (misplaced) {
        fail({ kind: "stream", message: MISPLACED_MESSAGE });
      } else if (streamError !== null) {
        // The server always follows an error with [DONE]; the error wins.
        fail({ kind: "stream", message: streamError });
      } else if (!sawDone) {
        // The server always sends [DONE]. Its absence means the answer was cut
        // off, so keep the partial text but do not let it pass as complete.
        fail({ kind: "truncated", message: TRUNCATED_MESSAGE });
      } else {
        controllerRef.current = null;
        setStatus("idle");
      }
    },
    [setMessages, settleAssistant],
  );

  return { messages, send, stop, setMessages, status, error };
}
