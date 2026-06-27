import { createCompletion, createParsedCompletion } from "@anvia/core";
import { input } from "@inquirer/prompts";
import z from "zod";
import { getModel } from "./utils";

const DEFAULT_TRANSCRIPTION = `
Project Alpha Launch Alignment Meeting
Participants: Alice (PM), Bob (Tech Lead), Charlie (QA), Diana (Product Designer)

Alice: Welcome everyone. Let's align on the launch checklist for Project Alpha. We need to decide on our final database strategy, launch date, and talk about risks.
Bob: Regarding the database, after analyzing the trade-offs, I strongly suggest PostgreSQL over DynamoDB. It fits our relational data model much better and will prevent complex joins later.
Diana: I agree. The schema is highly relational.
Alice: Okay, so let's finalize that. We will use PostgreSQL. Next, the launch date. We were aiming for Monday, but Charlie, how is the QA looking?
Charlie: Monday is too tight. I found 3 critical bugs in the payment integration yesterday. I need at least until Wednesday to verify the fixes.
Bob: I can have those bug fixes ready by Monday evening.
Alice: In that case, let's postpone the launch to next Friday. That gives Charlie ample time to verify.
Charlie: That works.
Bob: Sounds safe.
Alice: Great. So the decisions are PostgreSQL for DB, and Friday as the launch date.
Alice: Now, let's talk about risks. What are the key concerns?
Bob: The biggest risk is the third-party payment gateway's rate limits. During load testing, we saw some throttling. If we get hit with high traffic, users might see 429 errors.
Charlie: Also, if the third-party API goes down, we don't have a fallback mechanism yet.
Alice: Good catch. That's a high risk. Bob, can you look into implementing a basic retry logic or fallback by Wednesday?
Bob: Yes, I will do that. I'll add retry logic with exponential backoff.
Alice: Diana, is the final checkout flow design finalized?
Diana: Yes, but I need to hand over the assets to Bob. I will upload the designs to Figma and send him the link today.
Alice: Perfect. Charlie, you'll need to create the automated test suite for the payment flows once Bob updates them.
Charlie: Yes, I will write the integration tests by Thursday.
Alice: Okay, let's summarize the actions. Diana is sending Figma assets today. Bob is implementing the retry logic and PostgreSQL setup by Wednesday. Charlie is writing the payment integration tests by Thursday.
Alice: Any other business? No? Great meeting, thank you everyone!
`;

const INTENT_SCHEMA = z.object({
  intent: z.enum(["decisions", "risks", "action_items", "all"]),
  confidence: z.number(),
});

const DecisionsSchema = z.object({
  decisions: z.array(
    z.object({
      decision: z.string().describe("What decision was made"),
      rationale: z
        .string()
        .describe("The rationale or reason for this decision"),
      decidedBy: z.string().describe("Who made or agreed to this decision"),
    }),
  ),
});

const RisksSchema = z.object({
  risks: z.array(
    z.object({
      risk: z.string().describe("The identified risk or concern"),
      severity: z
        .enum(["high", "medium", "low"])
        .describe("The severity level of the risk"),
      mitigation: z
        .string()
        .describe("Proposed mitigation or fallback plan if mentioned, or NONE"),
    }),
  ),
});

const ActionItemsSchema = z.object({
  actionItems: z.array(
    z.object({
      task: z.string().describe("The description of the task/action item"),
      assignee: z.string().describe("Who is responsible for this task"),
      deadline: z
        .string()
        .describe("The deadline or timeline for this task, or NONE"),
    }),
  ),
});

const SynthesisSchema = z.object({
  executiveSummary: z
    .string()
    .describe("A high-level executive summary of the meeting"),
  keyTakeaway: z
    .string()
    .describe("The main takeaway or overarching theme of the meeting"),
  overallHealthOfProject: z
    .enum(["healthy", "at_risk", "critical"])
    .describe("Assessment of the project health based on the meeting content"),
});

async function main() {
  try {
    const transcriptInput = await input({
      message:
        "Please paste the meeting transcription (or press Enter to use the default sample transcript):\n",
    });

    const transcript = transcriptInput.trim() || DEFAULT_TRANSCRIPTION;

    if (!transcriptInput.trim()) {
      console.log(
        "\nUsing default sample transcript (Project Alpha Launch Alignment Meeting)...",
      );
    }

    while (true) {
      const userQuery = await input({
        message:
          "\nWhat would you like to extract or ask about the meeting? (e.g., 'What decisions?', 'Show risks', 'Action items', 'all' to summarize everything, or 'exit' to quit):\n",
      });

      const cleanedInput = userQuery.toLowerCase().trim();
      if (
        cleanedInput === "exit" ||
        cleanedInput === "no" ||
        cleanedInput === "quit"
      ) {
        console.log("Thank you!");
        break;
      }

      if (!userQuery.trim()) {
        console.log("Please enter a valid request.\n");
        continue;
      }

      console.log("Analyzing user query intent...");
      const userIntent = await createParsedCompletion(getModel(), {
        input: userQuery,
        instructions: "Analyze the user's query and classify it.",
        schema: INTENT_SCHEMA,
      });

      console.log(
        `Detected Intent: ${userIntent.data.intent} (Confidence: ${userIntent.data.confidence})`,
      );

      if (userIntent.data.intent === "decisions") {
        console.log("Extracting decisions from transcript...");
        const response = await createParsedCompletion(getModel(), {
          instructions:
            "Extract all major decisions made during the meeting, including who made them and the rationale. If no decisions were made, return an empty array.",
          input: `Transcript: ${transcript}`,
          schema: DecisionsSchema,
        });

        console.log("Generating final short answer...");
        const finalAnswer = await createCompletion(getModel(), {
          instructions:
            "Summarize the extracted decisions JSON into a brief, short, conversational list of decisions. Do not output raw JSON, give a short natural answer.",
          input: JSON.stringify(response.data),
        });

        console.log("\nAnswer:");
        console.log(finalAnswer.text);
      } else if (userIntent.data.intent === "risks") {
        console.log("Extracting risks from transcript...");
        const response = await createParsedCompletion(getModel(), {
          instructions:
            "Identify and extract all potential risks, blocker issues, and concerns raised during the meeting along with their severity and mitigations. If no risks were raised, return an empty array. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
          input: `Transcript: ${transcript}`,
          schema: RisksSchema,
        });

        console.log("Generating final short answer...");
        const finalAnswer = await createCompletion(getModel(), {
          instructions:
            "Summarize the extracted risks JSON into a brief, short, conversational list of risks and mitigations. Do not output raw JSON, give a short natural answer.",
          input: JSON.stringify(response.data),
        });

        console.log("\nAnswer:");
        console.log(finalAnswer.text);
      } else if (userIntent.data.intent === "action_items") {
        console.log("Extracting action items from transcript...");
        const response = await createParsedCompletion(getModel(), {
          instructions:
            "Extract all actionable tasks, action items, assigned owners, and deadlines discussed in the meeting. If no action items were discussed, return an empty array. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
          input: `Transcript: ${transcript}`,
          schema: ActionItemsSchema,
        });

        console.log("Generating final short answer...");
        const finalAnswer = await createCompletion(getModel(), {
          instructions:
            "Summarize the extracted action items JSON into a brief, short, conversational list of tasks, owners, and deadlines. Do not output raw JSON, give a short natural answer.",
          input: JSON.stringify(response.data),
        });

        console.log("\nAnswer:");
        console.log(finalAnswer.text);
      } else if (userIntent.data.intent === "all") {
        console.log(
          "Running parallel extractions for decisions, risks, and action items...",
        );

        const [decisionsRes, risksRes, actionItemsRes] = await Promise.all([
          createParsedCompletion(getModel(), {
            instructions:
              "Extract all major decisions made during the meeting, including who made them and the rationale. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
            input: `Transcript: ${transcript}`,
            schema: DecisionsSchema,
          }),
          createParsedCompletion(getModel(), {
            instructions:
              "Identify and extract all potential risks, blocker issues, and concerns raised during the meeting along with their severity and mitigations. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
            input: `Transcript: ${transcript}`,
            schema: RisksSchema,
          }),
          createParsedCompletion(getModel(), {
            instructions:
              "Extract all actionable tasks, action items, assigned owners, and deadlines discussed in the meeting. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
            input: `Transcript: ${transcript}`,
            schema: ActionItemsSchema,
          }),
        ]);

        console.log("Synthesizing overall summary...");
        const synthesisRes = await createParsedCompletion(getModel(), {
          instructions:
            "Synthesize the extracted meeting decisions, risks, and action items into a clean overall summary. Return ONLY valid JSON matching the schema, with no conversational text or introductions.",
          input: JSON.stringify({
            decisions: decisionsRes.data.decisions,
            risks: risksRes.data.risks,
            actionItems: actionItemsRes.data.actionItems,
          }),
          schema: SynthesisSchema,
        });

        console.log("Generating final short answer...");
        const finalAnswer = await createCompletion(getModel(), {
          instructions:
            "Create a brief, short, conversational executive summary based on the overall health, summary, key takeaways, and key decisions/risks/actions from the synthesis data. Dont miss the action plan, while keep it short you should keep the action plan.",
          input: JSON.stringify(synthesisRes.data),
        });

        console.log("\nAnswer:");
        console.log(finalAnswer.text);
      }
    }
  } catch (error) {
    console.error("An error occurred:", error);
  }
}

main();
