import { GoogleGenAI, Type } from "@google/genai";
import type { Paper } from '../types';

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export async function generateResearchProfile(publicationHistory: string): Promise<string> {
  const model = 'gemini-2.5-pro';
  const prompt = `Analyze the following list of publications from genetics researcher Dr. John Schimenti. Based on these publications, create a detailed and structured research profile summarizing his core interests. This profile will be used to filter scientific literature.

The profile must include the following sections, each with a bulleted list of specific terms:
1.  **Core Research Topics & Keywords:** (e.g., meiosis, DNA repair, genome instability, spermatogenesis, mouse models, genetic recombination, aneuploidy)
2.  **Key Methodologies & Approaches:** (e.g., CRISPR/Cas9 gene editing, forward genetic screening, mouse genetics, molecular biology techniques, whole-genome sequencing)
3.  **Specific Subfields:** (e.g., Mammalian Genetics, Developmental Biology, Molecular Biology, Reproductive Biology)

Please format the output clearly with markdown headings for each section.

Publication History:
---
${publicationHistory}
---
`;

  const response = await ai.models.generateContent({
    model: model,
    contents: prompt,
  });

  return response.text;
}

const paperSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "The full title of the paper.",
        },
        authors: {
          type: Type.STRING,
          description: "The list of authors, usually the first few followed by et al.",
        },
        journal: {
          type: Type.STRING,
          description: "The name of the journal the paper was published in.",
        },
        relevance: {
          type: Type.STRING,
          description: "A brief, 1-2 sentence explanation of why this paper is relevant to the researcher's interests.",
        },
        doi: {
          type: Type.STRING,
          description: "The Digital Object Identifier (DOI) of the paper, if available. Otherwise, this should be null.",
          nullable: true,
        },
        url: {
            type: Type.STRING,
            description: "The direct URL to the article on the journal's website, if available in the eTOC. Otherwise, this should be null.",
            nullable: true,
        },
      },
      required: ["title", "authors", "journal", "relevance"],
    },
};


export async function analyzeETocs(researchProfile: string, eTocContent: string): Promise<Paper[]> {
    const model = 'gemini-2.5-pro';
    const prompt = `
You are an expert research assistant for a geneticist.
The researcher's detailed profile is:
---
${researchProfile}
---

Below is the content (potentially including HTML) from one or more electronic Table of Contents (eTOC) emails from scientific journals (Cell, Nature, Science, genetics, molecular biology, and developmental biology journals).
Analyze the list of papers and identify which ones are highly relevant to the researcher's profile.

For each relevant paper, extract the following information:
- The title
- The authors
- The journal name
- A very brief (1-2 sentences) explanation of why it is relevant.
- The Digital Object Identifier (DOI), if present.
- The direct URL to the article on the journal's website, if present. Parse URLs from hyperlinks (<a> tags) if the content is HTML.

Return the results as a valid JSON array. Each object in the array must match the provided schema.

If no papers are relevant, return an empty array.

eTOC Content:
---
${eTocContent}
---
`;

    const response = await ai.models.generateContent({
        model: model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: paperSchema,
        },
    });

    const jsonString = response.text;
    try {
        const papers: Paper[] = JSON.parse(jsonString);
        return papers;
    } catch (e) {
        console.error("Failed to parse Gemini response as JSON:", jsonString);
        throw new Error("The model returned an invalid data format.");
    }
}