import { NextResponse } from "next/server";

// Mock data for demonstration - In production, this would be a Prisma query
const cities = [
  { id: "1", name: "Mumbai", state: "Maharashtra" },
  { id: "2", name: "Delhi", state: "Delhi" },
  { id: "3", name: "Bangalore", state: "Karnataka" },
  { id: "4", name: "Hyderabad", state: "Telangana" },
  { id: "5", name: "Ahmedabad", state: "Gujarat" },
  { id: "6", name: "Chennai", state: "Tamil Nadu" },
  { id: "7", name: "Kolkata", state: "West Bengal" },
  { id: "8", name: "Pune", state: "Maharashtra" },
  { id: "9", name: "Jaipur", state: "Rajasthan" },
  { id: "10", name: "Lucknow", state: "Uttar Pradesh" },
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.toLowerCase() || "";

  if (query.length < 2) {
    return NextResponse.json([]);
  }

  // Simulate database delay for performance testing
  // await new Promise(resolve => setTimeout(resolve, 100));

  const filteredCities = cities.filter(
    (city) =>
      city.name.toLowerCase().includes(query) ||
      city.state.toLowerCase().includes(query)
  ).slice(0, 5); // Limit results for performance

  return NextResponse.json(filteredCities);
}
