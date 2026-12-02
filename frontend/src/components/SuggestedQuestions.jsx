// Verbatim from the build prompt's chat-window section. Do not reword.
export const SUGGESTED_QUESTIONS = [
  "Tell me about Gaurav",
  "What are his strongest projects?",
  "Which skills does he have for data analysis?",
  "Is he a fit for my job description?",
];

export default function SuggestedQuestions({ onSelect }) {
  return (
    <div className="suggestions" role="group" aria-label="Suggested questions">
      {SUGGESTED_QUESTIONS.map((q) => (
        <button key={q} type="button" className="chip" onClick={() => onSelect(q)}>
          {q}
        </button>
      ))}
    </div>
  );
}
