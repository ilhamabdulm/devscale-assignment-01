import { createCompletion, createParsedCompletion } from "@anvia/core";
import { input } from "@inquirer/prompts";
import z from "zod";
import { getModel } from "./utils";

const PROMPT_INTENT = {
  technical:
    "You are technical support, give step by step resolution for user problems",
  marketing:
    "You are marketing expert tell user about existing discount and promotions",
};

const INTENT_SCHEMA = z.object({
  intent: z.enum(["technical", "marketing"]),
  confidence: z.number(),
});

const EvaluationSchema = z.object({
  passed: z.boolean(),
  score: z.number(),
  reasoning: z.string(),
});

async function main() {
  try {
    while (true) {
      const inputUser = await input({ message: "Can i help you?\n" });

      if (
        inputUser.toLowerCase().includes("exit") ||
        inputUser.toLowerCase().includes("no")
      ) {
        console.log("Thank you!");
        break;
      }

      const userIntent = await createParsedCompletion(getModel(), {
        input: inputUser,
        instructions:
          "You are AI assistant, help me analyze user intent from message",
        schema: INTENT_SCHEMA,
      });

      const draft = await createCompletion(getModel(), {
        input: inputUser,
        instructions: PROMPT_INTENT[userIntent.data.intent],
      });

      let finalReponse = draft.text;

      const evaluation = await createParsedCompletion(getModel(), {
        input: finalReponse,
        instructions:
          "Evaluate the response wheter the response is polite, calm and encouraging. Offer an appology response if needed",
        schema: EvaluationSchema,
      });

      if (!evaluation.data.passed) {
        const revision = await createCompletion(getModel(), {
          input: `Original input: ${inputUser}`,
          instructions: `Revise the answer based on this evaluation ${evaluation.data.reasoning} and keep it short answer`,
        });

        finalReponse = revision.text;
      }

      console.log("Answer: ");
      console.log(finalReponse);
      console.log("\n");
    }
  } catch (error) {
    console.error("An error occurred:", error);
  }
}

main();
