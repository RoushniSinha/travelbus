"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, MapPin, Loader2 } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface City {
  id: string;
  name: string;
  state: string;
}

interface CitySearchProps {
  label: string;
  placeholder: string;
  value?: City;
  onChange: (city: City) => void;
  error?: string;
}

export default function CitySearch({ label, placeholder, value, onChange, error }: CitySearchProps) {
  const [query, setQuery] = useState(value?.name || "");
  const [results, setResults] = useState<City[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debouncedQuery = useDebounce(query, 300);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults([]);
      return;
    }

    const fetchCities = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(debouncedQuery)}`);
        const data = await res.json();
        setResults(data);
      } catch (err) {
        console.error("Failed to fetch cities:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCities();
  }, [debouncedQuery]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      handleSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const handleSelect = (city: City) => {
    setQuery(city.name);
    onChange(city);
    setIsOpen(false);
    setResults([]);
    setActiveIndex(-1);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 ml-1">
        {label}
      </label>
      
      <div className="relative group">
        <div className={cn(
          "flex items-center gap-3 px-4 py-4 bg-white border rounded-2xl transition-all duration-200",
          isOpen ? "ring-2 ring-blue-500 border-transparent shadow-lg" : "border-slate-200 hover:border-slate-300",
          error && "border-red-500 ring-red-500"
        )}>
          <MapPin className={cn("w-5 h-5 transition-colors", isOpen ? "text-blue-500" : "text-slate-400")} />
          <input
            type="text"
            className="w-full bg-transparent outline-none text-slate-900 font-medium placeholder:text-slate-400"
            placeholder={placeholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls="city-results"
          />
          {isLoading && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
        </div>

        {error && <p className="mt-1 text-xs font-medium text-red-500 ml-1">{error}</p>}

        <AnimatePresence>
          {isOpen && results.length > 0 && (
            <motion.ul
              id="city-results"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 overflow-hidden max-h-64 overflow-y-auto"
              role="listbox"
            >
              {results.map((city, index) => (
                <li
                  key={city.id}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors",
                    index === activeIndex ? "bg-blue-50 text-blue-700" : "hover:bg-slate-50 text-slate-700"
                  )}
                  onClick={() => handleSelect(city)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                    <MapPin className="w-4 h-4 text-slate-400" />
                  </div>
                  <div>
                    <div className="font-bold">{city.name}</div>
                    <div className="text-xs text-slate-500">{city.state}</div>
                  </div>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
