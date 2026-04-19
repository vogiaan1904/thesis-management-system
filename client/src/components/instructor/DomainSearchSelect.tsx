import { useState, useRef, useEffect, useCallback } from "react";
import { X, Search, Plus, Loader2, Send } from "lucide-react";
import { useSearchDomains, useRequestDomain } from "../../hooks/useDomains";
import { Domain } from "../../types";

interface DomainSearchSelectProps {
  selectedDomains: { id: string; name: string }[];
  onAdd: (domain: { id: string; name: string }) => void;
  onRemove: (domainId: string) => void;
}

export default function DomainSearchSelect({
  selectedDomains,
  onAdd,
  onRemove,
}: DomainSearchSelectProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestReason, setRequestReason] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: results = [], isLoading } = useSearchDomains(debouncedQuery);
  const requestDomain = useRequestDomain();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setShowRequestForm(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selectedIds = new Set(selectedDomains.map((d) => d.id));
  const filteredResults = results.filter((d: Domain) => !selectedIds.has(d.id));

  const exactMatch = results.some(
    (d: Domain) => d.name.toLowerCase() === query.trim().toLowerCase()
  );
  const showRequestOption =
    query.trim().length >= 2 &&
    !exactMatch &&
    !selectedDomains.some(
      (d) => d.name.toLowerCase() === query.trim().toLowerCase()
    );

  const handleSelect = useCallback(
    (domain: { id: string; name: string }) => {
      onAdd(domain);
      setQuery("");
      setDebouncedQuery("");
      inputRef.current?.focus();
    },
    [onAdd]
  );

  const handleRequestDomain = useCallback(async () => {
    const name = query.trim();
    if (!name) return;
    await requestDomain.mutateAsync({ name, reason: requestReason || undefined });
    setShowRequestForm(false);
    setRequestReason("");
    setQuery("");
    setDebouncedQuery("");
  }, [query, requestReason, requestDomain]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (
      e.key === "Backspace" &&
      query === "" &&
      selectedDomains.length > 0
    ) {
      onRemove(selectedDomains[selectedDomains.length - 1].id);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Selected domains as chips */}
      {selectedDomains.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selectedDomains.map((domain) => (
            <span
              key={domain.id}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#7C2946]/10 text-sm text-[#7C2946]"
            >
              {domain.name}
              <button
                type="button"
                onClick={() => onRemove(domain.id)}
                className="hover:bg-[#7C2946]/20 rounded-full p-0.5 transition-colors"
              >
                <X className="h-3 w-3" strokeWidth={2} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search input */}
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400"
          strokeWidth={1.5}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setShowRequestForm(false);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search domains..."
          className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
        />
      </div>

      {/* Dropdown results */}
      {isOpen && (query.length >= 1 || isLoading) && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-52 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2
                className="h-4 w-4 animate-spin text-gray-400"
                strokeWidth={1.5}
              />
            </div>
          ) : (
            <>
              {filteredResults.map((domain: Domain) => (
                <button
                  key={domain.id}
                  type="button"
                  onClick={() => handleSelect(domain)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left text-gray-900 hover:bg-gray-50 transition-colors"
                >
                  <Plus
                    className="h-3.5 w-3.5 text-gray-400 flex-shrink-0"
                    strokeWidth={1.5}
                  />
                  {domain.name}
                </button>
              ))}

              {filteredResults.length === 0 && !showRequestOption && (
                <div className="px-3 py-3 text-sm text-gray-500 text-center">
                  No domains found
                </div>
              )}

              {showRequestOption && !showRequestForm && (
                <button
                  type="button"
                  onClick={() => setShowRequestForm(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left text-[#7C2946] font-medium hover:bg-[#7C2946]/5 transition-colors border-t border-gray-100"
                >
                  <Send
                    className="h-3.5 w-3.5 flex-shrink-0"
                    strokeWidth={1.5}
                  />
                  Request "{query.trim()}"
                </button>
              )}

              {showRequestForm && (
                <div className="border-t border-gray-100 px-3 py-2 space-y-2">
                  <p className="text-xs text-gray-500">
                    Request "<span className="font-medium text-gray-700">{query.trim()}</span>" as a new domain
                  </p>
                  <textarea
                    value={requestReason}
                    onChange={(e) => setRequestReason(e.target.value)}
                    placeholder="Reason (optional)"
                    rows={2}
                    maxLength={500}
                    className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRequestForm(false);
                        setRequestReason("");
                      }}
                      className="px-2 py-1 text-xs text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestDomain}
                      disabled={requestDomain.isPending}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#7C2946] hover:bg-[#631d38] rounded-md transition-colors disabled:opacity-50"
                    >
                      {requestDomain.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <Send className="h-3 w-3" strokeWidth={1.5} />
                      )}
                      Submit
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
