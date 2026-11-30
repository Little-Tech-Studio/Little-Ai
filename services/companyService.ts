import { LinkedInCompanyInfo } from "../types";
import { parseGeminiError } from "./geminiService";

/**
 * Fetches company details using the provided API structure.
 */
export const fetchCompanyDetails = async (companyIdOrUrl: string): Promise<LinkedInCompanyInfo> => {
  const response = await fetch(`https://api.example.com/company?url=${encodeURIComponent(companyIdOrUrl)}`, {
    method: 'GET',
    headers: {
      'X-API-Key': 'YOUR_API_KEY_HERE'
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch company details');
  }

  return await response.json();
};

/**
 * Uses dedicated server proxy endpoint to analyze company data securely without exposing API keys.
 */
export const analyzeCompanyWithGemini = async (companyData: LinkedInCompanyInfo['data']) => {
  try {
    const res = await fetch("/api/analyze-company", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyData })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw parseGeminiError(data);

    return data.text || "Analysis completed.";
  } catch (err: any) {
    throw parseGeminiError(err);
  }
};
