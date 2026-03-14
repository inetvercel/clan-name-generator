"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Toaster } from "@/components/ui/toaster"
import { useToast } from "@/components/ui/use-toast"
import { Star, Copy, Save, RefreshCw, Trash2, Check, ClipboardList } from "lucide-react"
import { generateNamesWithAI } from "@/lib/nameGenerator"

const RATE_LIMIT = {
  MAX_GENERATIONS: 50, // Max generations per time window
  TIME_WINDOW: 60 * 60 * 1000, // 1 hour in milliseconds
  COOLDOWN: 3000, // 3 seconds cooldown between generations
}

interface RateLimitData {
  count: number
  timestamp: number
  lastGeneration: number
}

export default function GamingNameGenerator() {
  const [keyword, setKeyword] = useState("")
  const [nameType, setNameType] = useState("competitive")
  const [nameLength, setNameLength] = useState("varied")
  const [generatedNames, setGeneratedNames] = useState<string[]>([])
  const [savedNames, setSavedNames] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [showSavedNames, setShowSavedNames] = useState(false)
  const [copiedName, setCopiedName] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const [remainingGenerations, setRemainingGenerations] = useState(RATE_LIMIT.MAX_GENERATIONS)
  const [cooldownRemaining, setCooldownRemaining] = useState(0)
  const [isRateLimited, setIsRateLimited] = useState(false)
  const { toast } = useToast()
  const contentRef = useRef<HTMLDivElement>(null)

  const checkRateLimit = (): boolean => {
    const now = Date.now()
    const stored = localStorage.getItem("rateLimitData")
    let rateLimitData: RateLimitData = stored ? JSON.parse(stored) : { count: 0, timestamp: now, lastGeneration: 0 }

    // Reset if time window has passed
    if (now - rateLimitData.timestamp > RATE_LIMIT.TIME_WINDOW) {
      rateLimitData = { count: 0, timestamp: now, lastGeneration: 0 }
    }

    // Check cooldown
    const timeSinceLastGeneration = now - rateLimitData.lastGeneration
    if (timeSinceLastGeneration < RATE_LIMIT.COOLDOWN) {
      const remaining = Math.ceil((RATE_LIMIT.COOLDOWN - timeSinceLastGeneration) / 1000)
      setCooldownRemaining(remaining)
      toast({
        title: "Please Wait",
        description: `Wait ${remaining} seconds before generating again.`,
        variant: "destructive",
      })
      return false
    }

    // Check if rate limit exceeded
    if (rateLimitData.count >= RATE_LIMIT.MAX_GENERATIONS) {
      const timeUntilReset = RATE_LIMIT.TIME_WINDOW - (now - rateLimitData.timestamp)
      const minutesUntilReset = Math.ceil(timeUntilReset / 60000)
      setIsRateLimited(true)
      toast({
        title: "Rate Limit Reached",
        description: `You've reached the maximum of ${RATE_LIMIT.MAX_GENERATIONS} generations per hour. Try again in ${minutesUntilReset} minutes.`,
        variant: "destructive",
      })
      return false
    }

    // Update rate limit data
    rateLimitData.count++
    rateLimitData.lastGeneration = now
    localStorage.setItem("rateLimitData", JSON.stringify(rateLimitData))
    setRemainingGenerations(RATE_LIMIT.MAX_GENERATIONS - rateLimitData.count)
    setIsRateLimited(false)

    return true
  }

  const updateRemainingGenerations = () => {
    const now = Date.now()
    const stored = localStorage.getItem("rateLimitData")
    if (!stored) {
      setRemainingGenerations(RATE_LIMIT.MAX_GENERATIONS)
      setIsRateLimited(false)
      return
    }

    const rateLimitData: RateLimitData = JSON.parse(stored)

    // Reset if time window has passed
    if (now - rateLimitData.timestamp > RATE_LIMIT.TIME_WINDOW) {
      setRemainingGenerations(RATE_LIMIT.MAX_GENERATIONS)
      setIsRateLimited(false)
      localStorage.removeItem("rateLimitData")
      return
    }

    const remaining = RATE_LIMIT.MAX_GENERATIONS - rateLimitData.count
    setRemainingGenerations(remaining)
    setIsRateLimited(remaining <= 0)
  }

  const generateRandomNames = async (count: number, skipRateLimit = false) => {
    console.log("[v0] generateRandomNames called with count:", count)

    if (!skipRateLimit && !checkRateLimit()) {
      return []
    }

    const randomKeywords = ["phoenix", "shadow", "storm", "alpha", "omega", "apex", "elite", "venom", "titan", "havoc"]
    const randomTypes = ["competitive", "intimidating", "funny", "fantasy", "tactical"]
    const randomLengths = ["short", "medium", "long", "varied"]

    const keyword = randomKeywords[Math.floor(Math.random() * randomKeywords.length)]
    const type = randomTypes[Math.floor(Math.random() * randomTypes.length)]
    const length = randomLengths[Math.floor(Math.random() * randomLengths.length)]

    console.log("[v0] Random parameters selected:", { keyword, type, length })

    try {
      const names = await generateNamesWithAI(keyword, type, length, count)
      console.log("[v0] Successfully generated names:", names)
      return names
    } catch (error) {
      console.error("[v0] Error in generateRandomNames:", error)
      throw error
    }
  }

  const generateInitialNames = async () => {
    console.log("[v0] generateInitialNames starting")
    setIsGenerating(true)
    try {
      const names = await generateRandomNames(15, true)
      console.log("[v0] Setting generated names:", names)
      setGeneratedNames(names)
      console.log("[v0] Generated names successfully set")
    } catch (error) {
      console.error("[v0] Error generating initial names:", error)
      toast({
        title: "Error",
        description: "Failed to generate initial names. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
      console.log("[v0] generateInitialNames completed")
    }
  }

  useEffect(() => {
    console.log("[v0] Component mounted, starting initialization")

    const saved = localStorage.getItem("savedNames")
    if (saved) {
      setSavedNames(JSON.parse(saved))
      console.log("[v0] Loaded saved names from localStorage")
    }

    updateRemainingGenerations()

    console.log("[v0] About to call generateInitialNames")
    generateInitialNames()

    const handlePostMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "containerHeight") {
        const namesContainer = document.getElementById("names-container")
        if (namesContainer) {
          namesContainer.style.maxHeight = `${event.data.height - 400}px`
        }
      }
    }

    window.addEventListener("message", handlePostMessage)

    return () => {
      window.removeEventListener("message", handlePostMessage)
    }
  }, [])

  useEffect(() => {
    if (cooldownRemaining > 0) {
      const timer = setTimeout(() => {
        setCooldownRemaining(cooldownRemaining - 1)
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [cooldownRemaining])

  useEffect(() => {
    window.parent.postMessage({ type: "contentChanged" }, "*")
  }, [])

  const handleGenerate = async () => {
    if (keyword) {
      if (!checkRateLimit()) {
        return
      }

      setIsGenerating(true)
      console.log("Generating names for keyword:", keyword)
      try {
        console.log("Calling generateNamesWithAI")
        const names = await generateNamesWithAI(keyword, nameType, nameLength, 15)
        console.log("Generated names:", names)
        if (names.length === 0) {
          throw new Error("No names were generated. Please try again.")
        }
        setGeneratedNames(names)
      } catch (error) {
        console.error("Error generating names:", error)
        toast({
          title: "Error",
          description: error.message || "Failed to generate names. Please try again.",
          variant: "destructive",
        })
      } finally {
        setIsGenerating(false)
      }
    } else {
      console.log("No keyword provided")
      toast({
        title: "Error",
        description: "Please enter a theme or keyword before generating clan names.",
        variant: "destructive",
      })
    }
  }

  const handleRefreshAll = async () => {
    if (!checkRateLimit()) {
      return
    }
    await generateInitialNames()
  }

  const handleCopyName = (name: string) => {
    const fallbackCopy = (text: string) => {
      const textArea = document.createElement("textarea")
      textArea.value = text
      textArea.style.position = "fixed"
      textArea.style.left = "0"
      textArea.style.top = "0"
      textArea.style.opacity = "0"
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      try {
        document.execCommand("copy")
        setCopiedName(text)
        setTimeout(() => setCopiedName(null), 2000)
        toast({
          title: "Copied!",
          description: `"${name}" has been copied to your clipboard.`,
        })
      } catch (err) {
        console.error("Fallback: Oops, unable to copy", err)
        toast({
          title: "Error",
          description: "Unable to copy. Please try again.",
          variant: "destructive",
        })
      }
      document.body.removeChild(textArea)
    }

    if (!navigator.clipboard) {
      fallbackCopy(name)
      return
    }

    navigator.clipboard
      .writeText(name)
      .then(() => {
        setCopiedName(name)
        setTimeout(() => setCopiedName(null), 2000)
        toast({
          title: "Copied!",
          description: `"${name}" has been copied to your clipboard.`,
        })
      })
      .catch((err) => {
        console.error("Could not copy text: ", err)
        fallbackCopy(name)
      })
  }

  const handleSaveName = (name: string) => {
    if (!savedNames.includes(name)) {
      const updatedSavedNames = [...savedNames, name]
      setSavedNames(updatedSavedNames)
      localStorage.setItem("savedNames", JSON.stringify(updatedSavedNames))
      toast({
        title: "Saved!",
        description: `"${name}" has been added to your saved names.`,
      })
    } else {
      toast({
        title: "Already Saved",
        description: `"${name}" is already in your saved names.`,
        variant: "destructive",
      })
    }
  }

  const handleRemoveSavedName = (nameToRemove: string) => {
    const updatedSavedNames = savedNames.filter((name) => name !== nameToRemove)
    setSavedNames(updatedSavedNames)
    localStorage.setItem("savedNames", JSON.stringify(updatedSavedNames))
    toast({
      title: "Removed!",
      description: `"${nameToRemove}" has been removed from your saved names.`,
    })
  }

  const handleClearSavedNames = () => {
    setSavedNames([])
    localStorage.removeItem("savedNames")
    toast({
      title: "Cleared!",
      description: "All saved names have been cleared.",
    })
  }

  const handleCopyAllSaved = () => {
    if (savedNames.length === 0) return

    const allNames = savedNames.join("\n")

    const onSuccess = () => {
      setCopiedAll(true)
      setTimeout(() => setCopiedAll(false), 2000)
      toast({
        title: "Copied All!",
        description: `${savedNames.length} clan names copied to clipboard.`,
      })
    }

    const fallbackCopy = (text: string) => {
      const textArea = document.createElement("textarea")
      textArea.value = text
      textArea.style.position = "fixed"
      textArea.style.left = "0"
      textArea.style.top = "0"
      textArea.style.opacity = "0"
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      try {
        document.execCommand("copy")
        onSuccess()
      } catch (err) {
        console.error("Fallback: Unable to copy", err)
        toast({
          title: "Error",
          description: "Unable to copy. Please try again.",
          variant: "destructive",
        })
      }
      document.body.removeChild(textArea)
    }

    if (!navigator.clipboard) {
      fallbackCopy(allNames)
      return
    }

    navigator.clipboard
      .writeText(allNames)
      .then(() => {
        onSuccess()
      })
      .catch((err) => {
        console.error("Could not copy text: ", err)
        fallbackCopy(allNames)
      })
  }

  useEffect(() => {
    const sendHeightToParent = () => {
      if (contentRef.current) {
        const height = contentRef.current.offsetHeight
        window.parent.postMessage({ type: "iframeHeight", height: height }, "*")
      }
    }

    sendHeightToParent()

    const observer = new MutationObserver(sendHeightToParent)
    if (contentRef.current) {
      observer.observe(contentRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
      })
    }

    window.addEventListener("resize", sendHeightToParent)

    return () => {
      observer.disconnect()
      window.removeEventListener("resize", sendHeightToParent)
    }
  }, [contentRef])

  return (
    <div className="bg-white text-[#0F172A] p-4 sm:p-6 md:p-8 max-w-full overflow-hidden min-h-screen" ref={contentRef}>
      <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-lg border border-sky-100 p-4 sm:p-6 md:p-8">
        <div className="space-y-6">
          <div>
            <Label htmlFor="keyword" className="text-base sm:text-lg mb-2 block text-[#0F172A] font-semibold">
              Enter your clan theme or keyword
            </Label>
            <Input
              id="keyword"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g., Phoenix, Shadow, Elite, Apex, Storm"
              className="bg-white text-[#0F172A] border-sky-200 focus:border-sky-400 focus:ring-sky-400 placeholder:text-slate-400"
            />
          </div>

          <div>
            <Label className="text-base sm:text-lg mb-2 block text-[#0F172A] font-semibold">Clan Style</Label>
            <RadioGroup value={nameType} onValueChange={setNameType} className="flex flex-wrap gap-2 sm:gap-4">
              {[
                { value: "competitive", label: "Competitive" },
                { value: "intimidating", label: "Intimidating" },
                { value: "funny", label: "Funny" },
                { value: "fantasy", label: "Fantasy" },
                { value: "tactical", label: "Tactical" },
              ].map((type) => (
                <div key={type.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={type.value} id={type.value} className="border-sky-300 text-sky-500 data-[state=checked]:bg-sky-500 data-[state=checked]:border-sky-500" />
                  <Label htmlFor={type.value} className="text-sm sm:text-base text-[#0F172A]">
                    {type.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div>
            <Label className="text-base sm:text-lg mb-2 block text-[#0F172A] font-semibold">Clan Name Length</Label>
            <RadioGroup value={nameLength} onValueChange={setNameLength} className="flex flex-wrap gap-2 sm:gap-4">
              {[
                { value: "short", label: "Short (1-2 words)" },
                { value: "medium", label: "Medium (2-3 words)" },
                { value: "long", label: "Long (3-4 words)" },
                { value: "varied", label: "Varied" },
              ].map((length) => (
                <div key={length.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={length.value} id={length.value} className="border-sky-300 text-sky-500 data-[state=checked]:bg-sky-500 data-[state=checked]:border-sky-500" />
                  <Label htmlFor={length.value} className="text-sm sm:text-base text-[#0F172A]">
                    {length.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <Button
            onClick={handleGenerate}
            className="w-full bg-sky-500 text-white hover:bg-sky-600 font-bold py-2 sm:py-3 text-base sm:text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            disabled={isGenerating || cooldownRemaining > 0 || isRateLimited}
          >
            {isGenerating
              ? "Generating Clan Names..."
              : cooldownRemaining > 0
                ? `Wait ${cooldownRemaining}s...`
                : "Generate Clan Names"}
          </Button>
        </div>

        <div className="mt-6 sm:mt-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] mb-2 sm:mb-0">Your Clan Names:</h2>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => setShowSavedNames(!showSavedNames)}
                variant="outline"
                className="text-sky-600 border-sky-500 hover:bg-sky-500 hover:text-white text-sm sm:text-base bg-transparent"
              >
                <Star size={16} className="mr-2" />
                Saved Names ({savedNames.length})
              </Button>
              <Button
                onClick={handleRefreshAll}
                variant="outline"
                className="text-sky-500 border-sky-500 hover:bg-sky-500 hover:text-white text-sm sm:text-base bg-transparent disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isGenerating || cooldownRemaining > 0 || isRateLimited}
              >
                <RefreshCw size={16} className="mr-2" />
                Refresh All
              </Button>
            </div>
          </div>
          {showSavedNames && savedNames.length > 0 && (
            <div className="mb-4 p-4 bg-sky-50 rounded-lg border border-sky-100">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold text-[#0F172A]">Saved Names:</h3>
                <Button
                  onClick={handleCopyAllSaved}
                  variant="outline"
                  size="sm"
                  className={`transition-all duration-200 ${
                    copiedAll
                      ? "bg-sky-500 text-white border-sky-500 scale-105"
                      : "text-sky-500 border-sky-500 hover:bg-sky-500 hover:text-white bg-transparent"
                  }`}
                >
                  {copiedAll ? (
                    <Check size={16} className="mr-2 animate-in zoom-in duration-200" />
                  ) : (
                    <ClipboardList size={16} className="mr-2" />
                  )}
                  {copiedAll ? "Copied!" : "Copy All"}
                </Button>
              </div>
              <ul className="space-y-2 max-h-40 sm:max-h-60 overflow-y-auto">
                {savedNames.map((name, index) => (
                  <li key={index} className="flex justify-between items-center bg-white p-2 rounded border border-sky-100">
                    <span className="text-sm sm:text-base text-[#0F172A]">{name}</span>
                    <div className="space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyName(name)}
                        className="text-sky-500 hover:text-sky-600 hover:bg-sky-50"
                      >
                        {copiedName === name ? (
                          <Check size={16} className="text-sky-600 animate-in zoom-in duration-200" />
                        ) : (
                          <Copy size={16} />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveSavedName(name)}
                        className="text-red-500 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleClearSavedNames}
                className="w-full mt-4 bg-white hover:bg-red-500 text-red-500 hover:text-white border border-red-200 text-sm sm:text-base transition-colors"
              >
                Clear All Saved Names
              </Button>
            </div>
          )}
          <div
            id="names-container"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto"
            style={{ maxHeight: "400px" }}
          >
            {generatedNames.map((name, index) => (
              <div
                key={index}
                className="bg-white p-3 sm:p-4 rounded-lg hover:bg-sky-50 transition-all flex justify-between items-center border border-sky-100 hover:border-sky-200"
              >
                <span className="text-sm sm:text-base lg:text-lg break-all text-[#0F172A] font-medium">{name}</span>
                <div className="flex space-x-1 sm:space-x-2 ml-2 flex-shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyName(name)}
                    className={`p-1 sm:p-2 transition-all duration-200 bg-transparent ${
                      copiedName === name
                        ? "bg-sky-500 text-white border-sky-500 scale-110"
                        : "text-sky-500 border-sky-400 hover:bg-sky-500 hover:text-white"
                    }`}
                  >
                    {copiedName === name ? (
                      <Check size={14} className="animate-in zoom-in duration-200" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSaveName(name)}
                    className="text-sky-600 border-sky-500 hover:bg-sky-500 hover:text-white p-1 sm:p-2 bg-transparent"
                  >
                    <Save size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-[#0F172A]/50 mt-4">
        {remainingGenerations} / {RATE_LIMIT.MAX_GENERATIONS} generations remaining this hour
      </div>

      <Toaster />
    </div>
  )
}
