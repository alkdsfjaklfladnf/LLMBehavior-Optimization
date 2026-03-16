import { categorize, extractTags, flagForOps } from "../../src/research/categorizer";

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

describe("extractTags", () => {
  it("extracts known model names", () => {
    const tags = extractTags("LLaMA and Mistral for Code Generation");
    expect(tags).toContain("llama");
    expect(tags).toContain("mistral");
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
  it("flags agent-related items", () => {
    expect(flagForOps("Multi-Agent Systems Survey", "agentic workflows for coding agents...")).toBe(true);
  });

  it("flags code generation items", () => {
    expect(flagForOps("LLM for Code Generation", "improving code completion performance...")).toBe(true);
  });

  it("does not flag unrelated items", () => {
    expect(flagForOps("Protein Folding with AI", "predicting protein structures using deep learning")).toBe(false);
  });
});
