import express from 'express';
import path from 'path';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Initialize server-side Gemini client
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "YOUR_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not configured or placeholder detected. Falling back to rule-based summary.");
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Generates randomized high-fidelity mock emails for immediate zero-config testing
function generateRawMockEmails() {
  const result: Array<{ from: string; date: string; subject: string }> = [];
  const senders = [
    { from: "TechCrunch Newsletter <newsletter@techcrunch.com>", subject: "Daily TC: Big Tech's New Era" },
    { from: "LinkedIn Updates <updates@linkedin.com>", subject: "You have 3 new connection requests" },
    { from: "Amazon Promotions <promotions@amazon.com>", subject: "Selected Deals for You: Up to 40% Off" },
    { from: "GitHub Alerts <alerts@github.com>", subject: "[GitHub] Security Alert: Package dependency advisory" },
    { from: "Twitter/X Notifications <notifications@twitter.com>", subject: "Sarang, see what's popular in AI today" },
    { from: "Mom <mom@gmail.com>", subject: "Are you coming over for dinner this Sunday?" },
    { from: "Sarang Gurao <gurao.sarang@gmail.com>", subject: "Draft Agenda: AI Roadmap" },
    { from: "Medium Daily <digest@medium.com>", subject: "10 Coding Guidelines You Need to Follow" },
    { from: "Slack Notifications <no-reply@slack.com>", subject: "[Slack] Unread message in #product-marketing" },
    { from: "Spotify Premium <deals@spotify.com>", subject: "Your customized Release Radar is ready" },
    { from: "Heroku Billing <billing@heroku.com>", subject: "Invoice for Q2 2026 Sandbox Services" },
    { from: "Quora Lead <digest@quora.com>", subject: "What are the core value propositions of Product Management?" },
    { from: "Netflix Specials <info@netflix.com>", subject: "New Season Premiering This Friday!" }
  ];

  // Distribute 1,000 emails over the past 30 days
  const baseDate = new Date();
  for (let i = 0; i < 1000; i++) {
    // Highly skewed distribution representing automated newsletter flooding
    let senderIndex = 0;
    const rand = Math.random() * 100;
    if (rand < 25) {
      senderIndex = 0; // TechCrunch - 25%
    } else if (rand < 45) {
      senderIndex = 1; // LinkedIn - 20%
    } else if (rand < 60) {
      senderIndex = 2; // Amazon - 15%
    } else if (rand < 72) {
      senderIndex = 3; // GitHub - 12%
    } else if (rand < 82) {
      senderIndex = 4; // Twitter - 10%
    } else if (rand < 85) {
      senderIndex = 5; // Mom - 3% (Personal)
    } else if (rand < 88) {
      senderIndex = 6; // Self - 3% (Personal)
    } else if (rand < 92) {
      senderIndex = 7; // Medium - 4%
    } else if (rand < 95) {
      senderIndex = 8; // Slack - 3%
    } else {
      senderIndex = 9 + Math.floor(Math.random() * 4); // others - 5%
    }

    const sender = senders[senderIndex];
    // Create random timestamp over the last 30 days
    const randomDaysAgo = Math.random() * 30;
    const emailDate = new Date(baseDate.getTime() - randomDaysAgo * 24 * 60 * 60 * 1000);
    
    // Set a random hour of the day
    emailDate.setHours(Math.floor(Math.random() * 24));
    emailDate.setMinutes(Math.floor(Math.random() * 60));

    result.push({
      from: sender.from,
      date: emailDate.toISOString(),
      subject: `${sender.subject} #${Math.floor(Math.random() * 10000)}`
    });
  }

  return result;
}

// Gmail metadata parser helper
function parseFromHeader(fromValue: string) {
  let name = "";
  let email = "";
  
  if (fromValue.includes("<")) {
    const parts = fromValue.split("<");
    name = parts[0].trim().replace(/['"]/g, "");
    email = parts[1].replace(/>/g, "").trim();
  } else {
    email = fromValue.trim();
    name = email.split("@")[0];
  }
  
  return { name, email };
}

// Endpoint to fetch Gmail headers and run cognitive parsing via Gemini
app.post('/api/analyze-gmail', async (req, res) => {
  try {
    const { accessToken, useMock } = req.body;
    let rawEmails: Array<{ from: string; date: string; subject: string }> = [];
    let isMockMode = !!useMock;
    let apiWarning: string | null = null;

    if (!accessToken && !useMock) {
      return res.status(400).json({ error: 'No active Google auth session accessToken or fallback parameter provided' });
    }

    console.log(`Starting dynamic Gmail analysis. Mode: ${isMockMode ? 'MOCK/FALLBACK' : 'LIVE REAL WORLD'}`);

    if (isMockMode) {
      rawEmails = generateRawMockEmails();
    } else {
      try {
        // Step 1: List message IDs from live Gmail API
        let messagesList: any[] = [];
        let nextPageToken: string | undefined = undefined;
        
        // Loop to fetch up to 2 pages (1,000 maximum messages)
        console.log("Listing live email messages...");
        for (let i = 0; i < 2; i++) {
          const countToFetch = 500;
          let listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${countToFetch}`;
          if (nextPageToken) {
            listUrl += `&pageToken=${nextPageToken}`;
          }

          const listRes = await fetch(listUrl, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
          });

          if (!listRes.ok) {
            const errBody = await listRes.text();
            throw new Error(`Gmail API List failed with status ${listRes.status}: ${errBody}`);
          }

          const listData: any = await listRes.json();
          if (listData.messages) {
            messagesList = messagesList.concat(listData.messages);
          }
          nextPageToken = listData.nextPageToken;
          if (!nextPageToken || messagesList.length >= 1000) {
            break;
          }
        }

        // Limit list to 1,000 items maximum
        messagesList = messagesList.slice(0, 1000);
        console.log(`Discovered ${messagesList.length} Gmail message records. Fetching header metadata...`);

        if (messagesList.length === 0) {
          // Empty inbox safety valve: return empty structure or mock fallback
          return res.json({
            id: 'empty-inbox',
            timestamp: new Date().toISOString(),
            totalAudited: 0,
            topSenders: [],
            executiveSummary: "It looks like this inbox is completely empty or has no accessible messages. Congratulations, you have reached Inbox Zero natively!",
            categories: [
              { name: 'Newsletter', count: 0, percentage: 0, color: '#3b82f6' },
              { name: 'Promotion', count: 0, percentage: 0, color: '#ec4899' },
              { name: 'Alert/System', count: 0, percentage: 0, color: '#f59e0b' },
              { name: 'Social', count: 0, percentage: 0, color: '#06b6d4' },
              { name: 'Personal', count: 0, percentage: 0, color: '#10b981' }
            ],
            noiseScore: 0,
            humanRate: 100,
            recommendations: ["Maintain this clean slate!", "Excellent job keeping your digital life clutter-free."],
            hourlyDistribution: [],
            unsubscribeSuggestions: []
          });
        }

        // Step 2: Fetch detailed metadata headers of all listed message IDs concurrently in batches
        const concurrencyLimit = 40;
        const processedHeaders: typeof rawEmails = [];

        for (let i = 0; i < messagesList.length; i += concurrencyLimit) {
          const batch = messagesList.slice(i, i + concurrencyLimit);
          const batchPromises = batch.map(async (msg: any) => {
            try {
              const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Date&metadataHeaders=Subject`;
              const detailRes = await fetch(detailUrl, {
                headers: { 'Authorization': `Bearer ${accessToken}` }
              });

              if (detailRes.ok) {
                const detailData: any = await detailRes.json();
                const headers = detailData.payload?.headers || [];
                const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || 'Unknown Senders';
                const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date')?.value || new Date().toISOString();
                const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';

                return {
                  from: fromHeader,
                  date: dateHeader,
                  subject: subjectHeader
                };
              }
            } catch (innerErr) {
              // Gracefully continue on individual message download hiccups
              console.error(`Error loading details for message ${msg.id}:`, innerErr);
            }
            return null;
          });

          const batchResults = await Promise.all(batchPromises);
          for (const item of batchResults) {
            if (item) processedHeaders.push(item);
          }
        }

        rawEmails = processedHeaders;
        console.log(`Success! Fetched metadata details for ${rawEmails.length} active mails.`);
      } catch (liveFetchError) {
        console.error("Live Gmail API extraction failed, triggering sandbox demo mode as backup:", liveFetchError);
        const errStr = liveFetchError instanceof Error ? liveFetchError.message : String(liveFetchError);
        
        if (errStr.includes("403") || errStr.toLowerCase().includes("permission") || errStr.toLowerCase().includes("access")) {
          apiWarning = "Google Workspace credentials warning: The Gmail API needs to be enabled for your GCP project, or user account access is constrained. Fallback to high-fidelity mock data activated.";
        } else {
          apiWarning = `Live content loading exception: ${errStr}. Fallback to high-fidelity mock data activated.`;
        }
        
        rawEmails = generateRawMockEmails();
        isMockMode = true;
      }
    }

    // Aggregations calculated directly in Node server-side completely in-memory (FR-5.2 Ephemeral requirement)
    const senderCounts: Record<string, { count: number; name: string; rawFrom: string }> = {};
    const hourlyCounts: Record<number, number> = Array.from({ length: 24 }, (_, i) => 0).reduce((acc: any, val, idx) => {
      acc[idx] = 0;
      return acc;
    }, {});
    
    // Day distribution: 0 = Sun, 1 = Mon, etc.
    const weeklyCounts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

    rawEmails.forEach(email => {
      // Aggregate Top Senders
      const { name, email: address } = parseFromHeader(email.from);
      if (address) {
        const entry = senderCounts[address] || { count: 0, name: name || address, rawFrom: email.from };
        entry.count++;
        senderCounts[address] = entry;
      }

      // Aggregate Hourly
      try {
        const dateObj = new Date(email.date);
        if (!isNaN(dateObj.getTime())) {
          const hour = dateObj.getHours();
          hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;
          const day = dateObj.getDay();
          weeklyCounts[day] = (weeklyCounts[day] || 0) + 1;
        }
      } catch (e) {
        // fail silent
      }
    });

    // Formatting statistical structures for report display
    const totalCount = rawEmails.length;
    const sortedSenders = Object.entries(senderCounts)
      .map(([address, data]) => ({
        address,
        name: data.name,
        count: data.count,
        percentage: Number(((data.count / totalCount) * 100).toFixed(1)),
        rawFrom: data.rawFrom
      }))
      .sort((a, b) => b.count - a.count);

    const top5Senders = sortedSenders.slice(0, 5);

    // Prepare metadata package to send to Gemini for deep context analysis
    // This aggregates the stats directly reducing token burden and boosting speed instantly
    const compactSenderMetadata = sortedSenders.slice(0, 20).map(s => ({
      email: s.address,
      name: s.name,
      count: s.count,
      percentage: s.percentage
    }));

    // Extract some sample subjects to let AI determine types correctly
    const sampleSubjects = rawEmails.slice(0, 30).map(e => ({
      from: parseFromHeader(e.from).email,
      subj: e.subject
    }));

    const gemini = getGeminiClient();

    if (gemini) {
      console.log("Invoking sequential Gemini models fallback...");
      const systemInstruction = `You are an elite AI Systems Integrator and Google Workspace specialist. 
Analyze the provided email headers metrics summary of 1,000 messages. All computations must be returns as standard JSON.
Evaluate carefully which senders represent Automated Newsletters, Marketing Promotions, Social Notifications/updates, Critical System Alerts, or Personal/Human 1-on-1 correspondences.

Assign the exact categorical counts representing:
- 'Newsletter': Recurrent digests, updates, subscriptions
- 'Promotion': Ads, discounts, marketing codes, store orders
- 'Alert/System': Code commits, billing invoices, server alerts, security sign-ins
- 'Social': LinkedIn invites, Twitter alerts, Facebook mentions
- 'Personal': Genuine human writing, friends, co-workers, direct queries

Ensure the sum of these five category counts is exactly equal to the total audited emailsCount provided in the request (${totalCount}).

Calculate:
1. 'noiseScore': an integer 0-100 indicating how overwhelmed this inbox is by automated junk/newsletters/promotions (high newsletter/promos = high noise).
2. 'humanRate': an integer 0-100 representing the approximate percentage of true interactive human mail.
3. 'executiveSummary': 3-4 professional, highly readable paragraphs summarizing their email health, prominent bottlenecks, and an analysis of notifications vs actual interactive human productivity.
4. 'recommendations': A list of 4 concrete, actionable operational strategies to regain control of their digital workspace.
5. 'unsubscribeSuggestions': 3 specific high-volume automated sender addresses that are major sources of inbox noise and recommended for unsubscribing/blocking.

Return the JSON matching the strict schema.`;

      const promptText = `
Total Emails Audited: ${totalCount}
Top 20 high-volume Senders distribution: ${JSON.stringify(compactSenderMetadata)}
Sample subjects for cataloging categories correctly: ${JSON.stringify(sampleSubjects)}

Please generate the inbox analysis report structure in strict compliance with the Schema definition.`;

      const modelsToTry = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
      let apiResponse = null;
      let modelError: any = null;

      for (const md of modelsToTry) {
        try {
          console.log(`Analyzing workspace using model: ${md}...`);
          const attemptResponse = await gemini.models.generateContent({
            model: md,
            contents: promptText,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  noiseScore: { type: Type.INTEGER, description: 'Index from 0-100' },
                  humanRate: { type: Type.INTEGER, description: 'Index from 0-100' },
                  executiveSummary: { type: Type.STRING, description: 'Markdown-friendly report' },
                  categoryDistribution: {
                    type: Type.OBJECT,
                    properties: {
                      newsletter: { type: Type.INTEGER, description: 'Count' },
                      promotion: { type: Type.INTEGER, description: 'Count' },
                      systemAlert: { type: Type.INTEGER, description: 'Count' },
                      social: { type: Type.INTEGER, description: 'Count' },
                      personal: { type: Type.INTEGER, description: 'Count' }
                    },
                    required: ['newsletter', 'promotion', 'systemAlert', 'social', 'personal']
                  },
                  recommendations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  unsubscribeSuggestions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ['noiseScore', 'humanRate', 'executiveSummary', 'categoryDistribution', 'recommendations', 'unsubscribeSuggestions']
              }
            }
          });

          if (attemptResponse && attemptResponse.text) {
            apiResponse = attemptResponse;
            console.log(`Success! Diagnostics analysis successfully performed by model: ${md}`);
            break;
          }
        } catch (err: any) {
          console.warn(`Model ${md} generated a transient failure:`, err.message || err);
          modelError = err;
        }
      }

      if (apiResponse) {
        try {
          const geminiResult = JSON.parse(apiResponse.text || '{}');
          const dist = geminiResult.categoryDistribution || {};

          // Build complete HealthReport metadata properties
          const categories = [
            { name: 'Newsletter', count: dist.newsletter || 0, percentage: Number((((dist.newsletter || 0) / totalCount) * 100).toFixed(1)), color: '#3b82f6' },
            { name: 'Promotion', count: dist.promotion || 0, percentage: Number((((dist.promotion || 0) / totalCount) * 100).toFixed(1)), color: '#ec4899' },
            { name: 'Alert/System', count: dist.systemAlert || 0, percentage: Number((((dist.systemAlert || 0) / totalCount) * 100).toFixed(1)), color: '#f59e0b' },
            { name: 'Social', count: dist.social || 0, percentage: Number((((dist.social || 0) / totalCount) * 100).toFixed(1)), color: '#06b6d4' },
            { name: 'Personal', count: dist.personal || 0, percentage: Number((((dist.personal || 0) / totalCount) * 100).toFixed(1)), color: '#10b981' }
          ];

          // Format hourly time metrics
          const hourlyDistribution = Object.entries(hourlyCounts).map(([hour, count]) => ({
            label: `${hour.padStart(2, '0')}:00`,
            count: Number(count)
          }));

          const report = {
            id: `rep-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date().toISOString(),
            totalAudited: totalCount,
            topSenders: top5Senders.map(s => ({
              address: s.address,
              name: s.name,
              count: s.count,
              percentage: s.percentage
            })),
            executiveSummary: geminiResult.executiveSummary,
            categories,
            noiseScore: geminiResult.noiseScore,
            humanRate: geminiResult.humanRate,
            recommendations: geminiResult.recommendations,
            hourlyDistribution,
            unsubscribeSuggestions: geminiResult.unsubscribeSuggestions,
            isMockMode,
            apiWarning
          };

          return res.json(report);
        } catch (parseError: any) {
          console.error("Gemini response JSON parsing failed:", parseError);
          const parseErrStr = parseError instanceof Error ? parseError.message : String(parseError);
          apiWarning = (apiWarning ? apiWarning + " | " : "") + `Gemini output parse failed: ${parseErrStr}.`;
        }
      } else {
        const modelErrStr = modelError instanceof Error ? modelError.message : String(modelError);
        apiWarning = (apiWarning ? apiWarning + " | " : "") + `Gemini API services currently unavailable (${modelErrStr}). Directing to rule-based indexing backup engines.`;
      }
    }

    // Default High-Fidelity Rule-Based Analysis if Gemini is unconfigured or errors
    console.log("Using rule-based report generation fallback...");
    const counts = { newsletter: 0, promotion: 0, alert: 0, social: 0, personal: 0 };
    
    // Smart keyword-based categorizer for rules-based report
    rawEmails.forEach(email => {
      const fromLower = email.from.toLowerCase();
      const subLower = email.subject.toLowerCase();
      
      if (fromLower.includes('newsletter') || fromLower.includes('digest') || fromLower.includes('medium') || fromLower.includes('techcrunch') || subLower.includes('weekly') || subLower.includes('digest')) {
        counts.newsletter++;
      } else if (fromLower.includes('promo') || fromLower.includes('deal') || fromLower.includes('offer') || fromLower.includes('amazon') || fromLower.includes('store') || subLower.includes('sale') || subLower.includes('coupon')) {
        counts.promotion++;
      } else if (fromLower.includes('alert') || fromLower.includes('security') || fromLower.includes('billing') || fromLower.includes('invoice') || fromLower.includes('github') || fromLower.includes('no-reply') || fromLower.includes('noreply')) {
        counts.alert++;
      } else if (fromLower.includes('linkedin') || fromLower.includes('facebook') || fromLower.includes('twitter') || fromLower.includes('instagram') || fromLower.includes('social')) {
        counts.social++;
      } else {
        counts.personal++;
      }
    });

    const noiseScore = Math.min(100, Math.floor(((counts.newsletter + counts.promotion + counts.social) / totalCount) * 100));
    const humanRate = Math.max(0, Math.min(100, Math.floor((counts.personal / totalCount) * 100)));

    const categoriesFallback = [
      { name: 'Newsletter', count: counts.newsletter, percentage: Number(((counts.newsletter / totalCount) * 100).toFixed(1)), color: '#3b82f6' },
      { name: 'Promotion', count: counts.promotion, percentage: Number(((counts.promotion / totalCount) * 100).toFixed(1)), color: '#ec4899' },
      { name: 'Alert/System', count: counts.alert, percentage: Number(((counts.alert / totalCount) * 100).toFixed(1)), color: '#f59e0b' },
      { name: 'Social', count: counts.social, percentage: Number(((counts.social / totalCount) * 100).toFixed(1)), color: '#06b6d4' },
      { name: 'Personal', count: counts.personal, percentage: Number(((counts.personal / totalCount) * 100).toFixed(1)), color: '#10b981' }
    ];

    const hourlyDistributionFallback = Object.entries(hourlyCounts).map(([hour, count]) => ({
      label: `${hour.padStart(2, '0')}:00`,
      count: Number(count)
    }));

    const executiveSummaryFallback = `### 📊 rule-Based Email Health Diagnosis (Local Server Backup)

We audited a aggregate of **${totalCount} messages** inside your inbox workspace.

Based on our local heuristics parsing, your inbox is classified as **${noiseScore > 70 ? 'Severely Overwhelmed 🚨' : noiseScore > 40 ? 'Moderately Cluttered ⚠️' : 'Optimally Balanced ✨'}**. 

Automated newsletters and billing notifications take up a bulk of the traffic volumes (accounting for **${(counts.newsletter + counts.alert)} messages** combined). Your real-world personal conversation level sits at a modest **${humanRate}%**. 

This diagnostic indicates there is strong room to employ programmatic filters, clean old newsletters, and unsubscribe from repetitive deal feeds to regain full attention control.`;

    const generatedReport = {
      id: `rep-fallback-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      totalAudited: totalCount,
      topSenders: top5Senders.map(s => ({
        address: s.address,
        name: s.name,
        count: s.count,
        percentage: s.percentage
      })),
      executiveSummary: executiveSummaryFallback,
      categories: categoriesFallback,
      noiseScore,
      humanRate,
      recommendations: [
        "Unsubscribe from high-frequency news feeds that you haven't opened in over 14 days.",
        "Migrate automated development commits and alerts to designated communication workspaces like Slack or Discord.",
        "Set up Gmail customized inbox tabs specifically tagging 'Promotions' and 'Updates' to bypass primary notification sounds.",
        "Establish an annual digital detox schedule to archive or delete promotional mail in bulk."
      ],
      hourlyDistribution: hourlyDistributionFallback,
      unsubscribeSuggestions: top5Senders.slice(0, 3).map(s => s.address),
      isMockMode,
      apiWarning
    };

    return res.json(generatedReport);
  } catch (error: any) {
    console.error('Fatal API compilation error in Gmail Health Check backend:', error);
    res.status(500).json({ error: 'Internal system fault during Gmail analytical profiling', details: error.message });
  }
});

// Configure Vite integration for full-stack environments
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Gmail Health Check backend listening on port ${PORT}`);
  });
}

startServer();
