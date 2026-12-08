/** Small name lists for placeholders and test data. Not drawn from real people. */
export const NAMES = {
  indian: {
    first: { f: ["Aanya", "Diya", "Ishita", "Kavya", "Meera", "Nisha", "Priya", "Riya", "Saanvi", "Sneha", "Tanvi", "Lakshmi", "Pooja", "Divya", "Anjali"], m: ["Aarav", "Arjun", "Karthik", "Rahul", "Rohan", "Sai", "Vihaan", "Aditya", "Nikhil", "Pranav", "Ravi", "Suresh", "Varun", "Kiran", "Manish"] },
    last: ["Sharma", "Reddy", "Iyer", "Patel", "Nair", "Rao", "Gupta", "Singh", "Das", "Menon", "Kulkarni", "Joshi", "Chowdary", "Pillai", "Verma"],
  },
  english: {
    first: { f: ["Olivia", "Amelia", "Isla", "Ava", "Grace", "Ella", "Lily", "Sophie", "Emily", "Chloe"], m: ["Oliver", "George", "Harry", "Jack", "Noah", "Leo", "Oscar", "Arthur", "Henry", "Thomas"] },
    last: ["Smith", "Jones", "Taylor", "Brown", "Williams", "Wilson", "Johnson", "Davies", "Wright", "Evans"],
  },
  international: {
    first: { f: ["Sofia", "Yuki", "Amara", "Lucia", "Mei", "Fatima", "Ingrid", "Zara", "Elena", "Nia"], m: ["Mateo", "Kenji", "Omar", "Lucas", "Wei", "Diego", "Tomas", "Kwame", "Luca", "Arash"] },
    last: ["Garcia", "Tanaka", "Haddad", "Rossi", "Chen", "Silva", "Novak", "Okafor", "Kim", "Larsen"],
  },
} as const;

export type NameRegion = keyof typeof NAMES;
export type Gender = "any" | "f" | "m";

export function randomName(region: NameRegion | "mixed", gender: Gender, pick: (n: number) => number): { first: string; last: string } {
  const regions = Object.keys(NAMES) as NameRegion[];
  const r = NAMES[region === "mixed" ? regions[pick(regions.length)] : region];
  const g = gender === "any" ? (pick(2) ? "f" : "m") : gender;
  const firsts = r.first[g];
  return { first: firsts[pick(firsts.length)], last: r.last[pick(r.last.length)] };
}
