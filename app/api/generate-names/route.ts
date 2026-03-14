import { NextResponse } from "next/server"
import { generateText } from "ai"

export async function POST(req: Request) {
  console.log("[v0] API route called")
  try {
    const { keyword, type, length, count } = await req.json()
    console.log("[v0] Received parameters:", { keyword, type, length, count })

    console.log("[v0] OPENAI_API_KEY exists:", !!process.env.OPENAI_API_KEY)

    const prompt = `Generate ${count} unique and creative ${type} clan names based on the keyword "${keyword}". 
    The clan names should be ${length} in length (short: 1-2 words, medium: 2-3 words, long: 3-4 words, varied: mix of all lengths).
    Each clan name should be powerful, memorable, and ideal for gaming teams, esports squads, or guilds.
    The names should follow these rules:
    1. Be appropriate for all ages
    2. Sound like a professional gaming team or clan
    3. Include creative variations of the keyword
    4. Match the selected style (${type}):
       - "competitive": Professional esports-style names (e.g., Team Liquid, FaZe, Cloud9)
       - "intimidating": Dark, powerful, fearsome names (e.g., Death Legion, Shadow Reapers)
       - "funny": Humorous, quirky team names (e.g., Keyboard Warriors, Lag Lords)
       - "fantasy": Epic, mythical guild names (e.g., Dragon's Oath, Phoenix Rising)
       - "tactical": Military/strategic style (e.g., Alpha Squad, Strike Force)
    5. Be unique and catchy for gaming communities
    6. Can include words like: Clan, Team, Squad, Legion, Guild, Order, Force, Elite, etc.
    7. Avoid generic or overused names
    8. Consider using alliteration or powerful word combinations
    
    Return only the clan names separated by commas, no additional text.`

    console.log("[v0] Calling OpenAI API with model: openai/gpt-4o-mini")
    const { text } = await generateText({
      model: "openai/gpt-4o-mini",
      prompt: prompt,
    })

    console.log("[v0] OpenAI raw response:", text)

    const names = text
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name.length > 0)
      .slice(0, count)

    console.log("[v0] Processed names:", names)

    return NextResponse.json({ names })
  } catch (error) {
    console.error("[v0] Error generating names:", error)
    return NextResponse.json(
      {
        error: "Failed to generate names",
        details: error.message,
        stack: error.stack,
      },
      { status: 500 },
    )
  }
}
