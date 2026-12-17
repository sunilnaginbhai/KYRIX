import { randomUUID } from "node:crypto";
export function demoWorkspace(today) {
    const plans = [
        {
            id: randomUUID(),
            s: 0,
            goal: "Practise fractions for Friday’s maths quiz",
        },
        {
            id: randomUUID(),
            s: 1,
            goal: "Explain how distance, time and speed are related",
        },
    ];
    const tomorrow = new Date(today + "T12:00:00Z");
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const sessions = [
        {
            s: 0,
            title: "Compare two fractions",
            task: "Draw two equal strips. Shade one half of the first and three quarters of the second.",
            t: "09:00",
            status: "Done",
        },
        {
            s: 1,
            title: "Find a cyclist’s average speed",
            task: "A cyclist travels 12 km in 40 minutes. Convert the time to hours, then find the average speed.",
            t: "14:00",
            status: "Pending",
        },
        {
            s: 0,
            title: "Add fractions with different denominators",
            task: "Work out 1/2 + 1/3. Draw a diagram to check your answer.",
            t: "10:30",
            status: "Pending",
        },
    ];
    return {
        name: "Alex",
        onboarding: "done",
        notebooks: ["Maths", "Physics"],
        plans,
        events: sessions.map((row, i) => ({
            ...row,
            plan: plans[row.s].id,
            id: randomUUID(),
            d: i === 2 ? tomorrow.toISOString().slice(0, 10) : today,
            k: "Study",
            len: 30,
            p: "Medium",
        })),
        files: [
            {
                s: 0,
                type: "Note",
                name: "Working with fractions",
                body: "To add fractions, first write them with the same denominator. For example, 1/2 is 3/6 and 1/3 is 2/6. Together they make 5/6.",
            },
            {
                s: 1,
                type: "Note",
                name: "Distance, time and speed",
                body: "Average speed is total distance divided by total time. For an answer in kilometres per hour, measure distance in kilometres and convert minutes to hours first.",
            },
        ],
        deck: [
            { s: 0, q: "How many sixths are equal to one half?", a: "Three sixths." },
            { s: 0, q: "What is 1/2 + 1/3?", a: "Five sixths." },
            {
                s: 1,
                q: "How do you calculate average speed?",
                a: "Divide total distance by total time.",
            },
            {
                s: 1,
                q: "A runner covers 100 metres in 20 seconds. What is their average speed?",
                a: "5 metres per second.",
            },
        ],
        chat: [
            {
                s: 0,
                q: "Why can’t I add the denominators in 1/2 + 1/3?",
                a: "The denominator tells you the size of each piece. Halves and thirds are different sizes. Cut both into sixths so the pieces match: **3/6 + 2/6 = 5/6**.",
            },
            {
                s: 1,
                q: "I cycled 12 km in 40 minutes. How do I find my average speed in km/h?",
                a: "First convert 40 minutes to hours: 40 ÷ 60 = **2/3 of an hour**. Then divide distance by time: 12 ÷ (2/3) = **18 km/h**.",
            },
        ],
        scores: [],
        messages: [],
    };
}
