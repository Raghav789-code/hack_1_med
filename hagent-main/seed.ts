import { drizzle } from "drizzle-orm/node-postgres";
import { seed } from "drizzle-seed";
import { users, appointments } from "./app/schema";
import 'dotenv/config';

async function main() {
    const db = drizzle(process.env.DATABASE_URL!);
    await seed(db, { users, appointments }).refine((funcs) => ({
        users: {
            count: 4,
            with: {
                appointments: 10
            },
            columns: {
                age: funcs.int({ minValue: 10, maxValue: 100 })
            }
        }
    }));
}

main();
