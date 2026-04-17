"use client";

import React, { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftRight, Calendar as CalendarIcon, Search } from "lucide-react";
import { motion } from "framer-motion";
import { toast, Toaster } from "sonner";
import { searchSchema, type SearchFormData } from "@/lib/validations/search";
import CitySearch from "./CitySearch";
import { cn } from "@/lib/utils";

export default function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize form with URL params if present
  const { control, handleSubmit, setValue, watch, formState: { errors } } = useForm<SearchFormData>({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      from: searchParams.get("from") ? JSON.parse(decodeURIComponent(searchParams.get("from")!)) : undefined,
      to: searchParams.get("to") ? JSON.parse(decodeURIComponent(searchParams.get("to")!)) : undefined,
      date: searchParams.get("date") ? new Date(searchParams.get("date")!) : undefined,
    }
  });

  const fromCity = watch("from");
  const toCity = watch("to");

  // Proactive validation: If user selects same city, clear the other one or show error
  useEffect(() => {
    if (fromCity && toCity && fromCity.id === toCity.id) {
      // We don't clear automatically to avoid jarring UX, 
      // but the Zod resolver will catch it on submit.
      // However, we can trigger a manual validation check here if desired.
    }
  }, [fromCity, toCity]);

  const handleSwap = () => {
    if (!fromCity && !toCity) return;
    setValue("from", toCity, { shouldValidate: true });
    setValue("to", fromCity, { shouldValidate: true });
  };

  const onSubmit = (data: SearchFormData) => {
    const params = new URLSearchParams();
    params.set("from", encodeURIComponent(JSON.stringify(data.from)));
    params.set("to", encodeURIComponent(JSON.stringify(data.to)));
    params.set("date", data.date.toISOString());
    
    router.push(`/search?${params.toString()}`);
  };

  const onInvalid = (errors: any) => {
    // Show a toast for each validation error
    Object.values(errors).forEach((error: any) => {
      if (error.message) {
        toast.error(error.message, {
          position: "top-center",
          className: "rounded-2xl border-red-100 bg-white text-red-600 font-bold shadow-2xl",
        });
      }
    });
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4">
      <Toaster />
      <form 
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        className="bg-white/80 backdrop-blur-xl p-8 rounded-[40px] shadow-2xl border border-white/20 flex flex-col lg:flex-row items-end gap-6"
      >
        <div className="flex-grow grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_1fr] items-end gap-4 w-full">
          
          {/* From City */}
          <Controller
            name="from"
            control={control}
            render={({ field }) => (
              <CitySearch
                label="From"
                placeholder="Source City"
                value={field.value}
                onChange={field.onChange}
                error={errors.from?.message}
              />
            )}
          />

          {/* Swap Button */}
          <div className="flex justify-center pb-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.1, rotate: 180 }}
              whileTap={{ scale: 0.9 }}
              onClick={handleSwap}
              className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-colors shadow-sm"
            >
              <ArrowLeftRight className="w-5 h-5" />
            </motion.button>
          </div>

          {/* To City */}
          <Controller
            name="to"
            control={control}
            render={({ field }) => (
              <CitySearch
                label="To"
                placeholder="Destination City"
                value={field.value}
                onChange={field.onChange}
                error={errors.to?.message}
              />
            )}
          />

          {/* Date Picker (Simplified for this snippet) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 ml-1">
              Date of Journey
            </label>
            <Controller
              name="date"
              control={control}
              render={({ field }) => (
                <div className={cn(
                  "flex items-center gap-3 px-4 py-4 bg-white border rounded-2xl transition-all duration-200",
                  errors.date ? "border-red-500" : "border-slate-200 hover:border-slate-300"
                )}>
                  <CalendarIcon className="w-5 h-5 text-slate-400" />
                  <input
                    type="date"
                    className="w-full bg-transparent outline-none text-slate-900 font-medium"
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                    value={field.value ? field.value.toISOString().split("T")[0] : ""}
                  />
                </div>
              )}
            />
            {errors.date && <p className="text-xs text-red-500 ml-1">{errors.date.message}</p>}
          </div>
        </div>

        {/* Search Button */}
        <motion.button
          type="submit"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="w-full lg:w-auto px-10 py-4 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-blue-600/20 hover:bg-blue-700 transition-all"
        >
          <Search className="w-5 h-5" />
          Search Buses
        </motion.button>
      </form>
    </div>
  );
}
