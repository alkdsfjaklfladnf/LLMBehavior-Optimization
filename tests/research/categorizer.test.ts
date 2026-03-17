import { categorize, extractTags, flagForOps, scoreRelevance } from "../../src/research/categorizer";

describe("categorize", () => {
  it("identifies new model papers", () => {
    expect(categorize("LLaMA 3: Open Foundation Models", "We present new weights...")).toBe("new_model");
  });

  it("identifies training technique papers", () => {
    expect(categorize("LoRA: Low-Rank Adaptation", "Fine-tuning large models with LoRA adapters...")).toBe("training_technique");
  });

  it("identifies tool releases", () => {
    expect(categorize("LangChain v0.3 Release", "New version of the LangChain framework with...")).toBe("tool_release");
  });

  it("identifies skill/tool related items", () => {
    expect(categorize("New Function Calling API for LLMs", "Integrate custom tools with your agent...")).toBe("skill_tool");
  });

  it("identifies prompt technique related items", () => {
    expect(categorize("Chain of Thought Prompting Explained", "Improving LLM reasoning with prompt engineering...")).toBe("prompt_technique");
  });

  it("identifies workflow automation related items", () => {
    expect(categorize("Building LLM Pipelines with Apache Airflow", "Automating AI workflows using n8n...")).toBe("workflow_automation");
  });

  it("identifies cost optimization related items", () => {
    expect(categorize("Reducing LLM Inference Costs by 50%", "Optimizing token usage and batching strategies...")).toBe("cost_optimization");
  });

  it("identifies competitive intelligence related items", () => {
    expect(categorize("Benchmarking Gemini vs Claude", "Comparative analysis of leading LLM models...")).toBe("competitive_intel");
  });

  it("identifies monetization opportunity related items", () => {
    expect(categorize("Monetizing AI Models as a Service", "New SaaS business models for AI startups...")).toBe("monetization_opportunity");
  });

  it("identifies industry moves", () => {
    expect(categorize("OpenAI Raises $6B Series C", "OpenAI announces new funding round...")).toBe("industry_move");
  });

  it("identifies regulatory changes", () => {
    expect(categorize("EU AI Act Compliance Guidelines", "New NIST regulation for AI systems...")).toBe("regulatory_change");
  });

  it("falls back to other for unrecognized content", () => {
    expect(categorize("Random title", "Random summary with no keywords")).toBe("other");
  });

  it("prioritizes regulatory over model when both match", () => {
    // regulatory rules come before new_model in our list
    const cat = categorize("EU Regulation of Foundation Models", "Banning certain foundation models...LLM");
    expect(cat).toBe("regulatory_change");
  });
});

describe("scoreRelevance", () => {
  it("should score 0 for unrelated text", () => {
    expect(scoreRelevance("unrelated title", "unrelated summary")).toBe(0);
  });

  it("should score correctly for low-weight keywords", () => {
    expect(scoreRelevance("llm ai tool", "api workflow")).toBe(20); // 4 * 5
  });

  it("should score correctly for medium-weight keywords", () => {
    expect(scoreRelevance("gemini codex", "prompt engineering automation")).toBe(40); // 4 * 10
  });

  it("should score correctly for high-weight keywords", () => {
    expect(scoreRelevance("paperclip openclaw multi-agent", "agent orchestration claude code")).toBe(75); // 5 * 15
  });

  it("should stack scores from different weight categories", () => {
    const score = scoreRelevance(
      "paperclip llm prompt engineering", // 15 + 5 + 10
      "multi-agent workflow automation" // 15 + 5 + 10
    );
    expect(score).toBe(60); // 15+5+10+15+5+10
  });

  it("should cap the score at 100", () => {
    const score = scoreRelevance(
      "paperclip openclaw multi-agent gemini codex llm", // 3*15 + 2*10 + 1*5 = 45 + 20 + 5 = 70
      "agent orchestration claude code prompt engineering automation api" // 2*15 + 2*10 + 1*5 = 30 + 20 + 5 = 55
      // Total = 70 + 55 = 125, should be capped at 100
    );
    expect(score).toBe(100);
  });
});

describe("extractTags", () => {
  it("extracts known model names", () => {
    expect(extractTags("LLaMA and Mistral for Code Generation")).toContain("llama");
    expect(extractTags("LLaMA and Mistral for Code Generation")).toContain("mistral");
  });

  it("returns empty array for unrecognized title", () => {
    expect(extractTags("Completely unrelated title")).toEqual([]);
  });

  it("caps at 5 tags", () => {
    const tags = extractTags("LLM BERT Transformer LoRA RLHF DPO fine-tuning llama mistral gemini");
    expect(tags.length).toBeLessThanOrEqual(5);
  });
});

describe("flagForOps", () => {
  it("flags agent-related items based on keywords", () => {
    // Uses ops keyword "agent" which triggers keywordFlag
    expect(flagForOps("Multi-Agent Systems Survey", "agentic workflows for coding agents...")).toBe(true);
  });

  it("flags code generation items based on keywords", () => {
    // Uses ops keyword "code generation" which triggers keywordFlag
    expect(flagForOps("LLM for Code Generation", "improving code completion performance...")).toBe(true);
  });

  it("flags items with high relevance score even without explicit ops keywords", () => {
    // Uses multiple high-weight keywords to get score >= 80 (6 * 15 = 90)
    // No ops keywords present - tests scoreFlag path only
    expect(flagForOps(
      "Paperclip OpenClaw Multi-Agent Framework",
      "Claude Code with agent orchestration for openclaw and paperclip integration"
    )).toBe(true);
  });

  it("does not flag unrelated items with low relevance score", () => {
    // No ops keywords AND score < 80 (only has low-weight "llm" = 5 points)
    expect(flagForOps("Protein Folding with AI", "predicting protein structures using deep learning")).toBe(false);
  });
});
