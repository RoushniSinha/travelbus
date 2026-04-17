import { z } from "zod";

export const searchSchema = z.object({
  from: z.object({
    id: z.string(),
    name: z.string(),
  }, { required_error: "Please select a source city" }),
  to: z.object({
    id: z.string(),
    name: z.string(),
  }, { required_error: "Please select a destination city" }),
  date: z.date({
    required_error: "Travel date is required",
  })
}).refine((data) => data.from.id !== data.to.id, {
  message: "Source and destination cities cannot be the same",
  path: ["to"],
}).refine((data) => {
  const now = new Date();
  const selectedDate = new Date(data.date);
  
  // Reset time for date-only comparison
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const travelDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());

  // 1. Past Date Restriction
  if (travelDate < today) return false;

  // 2. 90-Day Future Restriction
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + 90);
  if (travelDate > maxDate) return false;

  return true;
}, {
  message: "Date must be between today and 90 days in the future",
  path: ["date"],
}).refine((data) => {
  // 3. Same-Day Edge Case: Ensure at least some buses could still be available
  const now = new Date();
  const travelDate = new Date(data.date);
  
  const isToday = travelDate.toDateString() === now.toDateString();
  if (isToday) {
    // If it's 11:55 PM, searching for "Today" is practically invalid for most routes
    // We validate that the search happens before the end of the day
    return now.getHours() < 23 || (now.getHours() === 23 && now.getMinutes() < 45);
  }
  return true;
}, {
  message: "It's too late to book for today. Please select a future date.",
  path: ["date"],
});

export type SearchFormData = z.infer<typeof searchSchema>;
