import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { useToast } from "./Toast";

export function CopyCommandButton({ command, size = 14, className = "" }) {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      addToast("Command copied to clipboard.", "success");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      addToast("Clipboard access denied.", "error");
    }
  };

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-icon btn-sm ${className}`}
      onClick={handleCopy}
      aria-label={copied ? "Copied!" : "Copy command"}
      title="Copy command"
    >
      {copied ? (
        <Check size={size} color="#22c55e" />
      ) : (
        <Copy size={size} />
      )}
    </button>
  );
}
