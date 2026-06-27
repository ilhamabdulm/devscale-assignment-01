import { createParsedCompletion } from "@anvia/core";
import { input } from "@inquirer/prompts";
import z from "zod";
import { getModel, tavilyClient } from "./utils";

const CompanyProfileSchema = z.object({
  name: z.string(),
  profile: z.string(),
  website: z.string(),
  industry: z.string(),
});

async function main() {
  try {
    while (true) {
      const companyName = await input({
        message: "Enter company name (or type 'exit' to quit):\n",
      });

      const cleanedInput = companyName.toLowerCase().trim();
      if (cleanedInput === "exit" || cleanedInput === "no") {
        console.log("Thank you!");
        break;
      }

      if (!companyName.trim()) {
        console.log("Please enter a valid company name.\n");
        continue;
      }

      console.log(`Searching for "${companyName}"...`);
      const searchResult = await tavilyClient.search(companyName, {
        searchDepth: "basic",
      });

      console.log(
        `Found ${searchResult.results.length} search results. Extracting information...`,
      );

      const response = await createParsedCompletion(getModel(), {
        instructions:
          "Extract the official/legal name, a short company profile or description of their business, the official website URL, and the industry from the search results. If a specific field cannot be found, return 'NONE' for that field. Do not repeat these instructions in the fields; output only the extracted information.",
        input: `Company Name: ${companyName}\nSearch results: ${JSON.stringify(searchResult.results)}`,
        schema: CompanyProfileSchema,
      });

      console.log("\nCompany Profile Result:");
      console.log(response.data);
      console.log("\n");
    }
  } catch (error) {
    console.error("An error occurred:", error);
  }
}

main();
