import { useEffect, useRef, useState } from "react";

export default function AsyncAutocomplete({
  id,
  inputRef,
  controlClassName = "",
  value,
  options,
  onInputChange,
  onSelect,
  getOptionValue,
  getOptionLabel,
  ariaLabel,
  placeholder = "",
  disabled = false,
  loading = false,
  error = "",
  onRetry,
  minimumCharacters = 1,
  hasSelection = false,
  searchCompleted = false,
  noOptionsMessage = "No se encontraron usuarios que coincidan con la búsqueda.",
  minimumCharactersMessage = "Escribe al menos 3 caracteres para buscar usuarios.",
  loadingMessage = "Buscando usuarios...",
  errorMessage = "No fue posible consultar los usuarios. Intenta nuevamente.",
}) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const trimmedValue = value.trim();
  const searchable = trimmedValue.length >= minimumCharacters;
  const showFeedback = open && !hasSelection && Boolean(trimmedValue);
  const showDropdown =
    showFeedback && searchable && !loading && !error && options.length > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [value, options]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  const selectOption = (option) => {
    onSelect(option);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!showDropdown || !searchable || loading || error || !options.length)
      return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      selectOption(options[activeIndex]);
    }
  };

  const listId = `${id}-options`;
  const activeOption =
    activeIndex >= 0 && options[activeIndex]
      ? `${id}-option-${getOptionValue(options[activeIndex])}`
      : undefined;

  return (
    <div className="async-autocomplete" ref={containerRef}>
      <div className={`async-autocomplete__control ${controlClassName}`.trim()}>
        <input
          ref={inputRef}
          id={id}
          type="search"
          role="combobox"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showDropdown}
          aria-activedescendant={activeOption}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => {
            if (trimmedValue) setOpen(true);
          }}
          onChange={(event) => {
            const nextValue = event.target.value;
            onInputChange(nextValue);
            setOpen(Boolean(nextValue.trim()));
          }}
          onKeyDown={handleKeyDown}
        />
      </div>
      {showDropdown && (
        <ul className="async-autocomplete__options" id={listId} role="listbox">
          {options.map((option, index) => (
            <li
              id={`${id}-option-${getOptionValue(option)}`}
              key={getOptionValue(option)}
              role="option"
              aria-selected={index === activeIndex}
              className={`async-autocomplete__option${index === activeIndex ? " async-autocomplete__option--active" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => selectOption(option)}
            >
              {getOptionLabel(option)}
            </li>
          ))}
        </ul>
      )}
      {showFeedback && (
        <div className="async-autocomplete__feedback">
          {loading && (
            <div className="async-autocomplete__message" role="status">
              {loadingMessage}
            </div>
          )}
          {!loading && error && (
            <div className="async-autocomplete__message" role="alert">
              {errorMessage}
              {onRetry && (
                <button type="button" onClick={onRetry}>
                  Reintentar
                </button>
              )}
            </div>
          )}
          {!loading && !error && !searchable && trimmedValue.length > 0 && (
            <div className="async-autocomplete__message" role="status">
              {minimumCharactersMessage}
            </div>
          )}
          {!loading &&
            !error &&
            searchable &&
            searchCompleted &&
            options.length === 0 && (
              <div className="async-autocomplete__message" role="status">
                {noOptionsMessage}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
