import { WebhookEvent, UserJSON } from '@clerk/nextjs/server';
import { headers } from 'next/headers';
import { Webhook } from 'svix';
import { db } from '@/app/db/server';
import { User, users } from '@/app/schema';
import { NextRequest, NextResponse } from 'next/server';
import { clerkClient } from '@clerk/nextjs/server';
import { eq } from 'drizzle-orm';

const webhookSecret = process.env.CLERK_WEBHOOK_SECRET || '';

async function validateRequest(request: Request) {
    const payloadString = await request.text()
    const headerPayload = await headers();

    const svixHeaders = {
        'svix-id': headerPayload.get('svix-id')!,
        'svix-timestamp': headerPayload.get('svix-timestamp')!,
        'svix-signature': headerPayload.get('svix-signature')!,
    }
    const wh = new Webhook(webhookSecret)
    return wh.verify(payloadString, svixHeaders) as WebhookEvent
}

export async function POST(request: Request) {
    const payload = await validateRequest(request);
    const payloadData = payload.data as UserJSON;
    const user = {
        userId: payload.data.id,
        name: `${payloadData.first_name} ${payloadData.last_name}`,
        email: payloadData.email_addresses[0].email_address
    } as User;
    await db.insert(users).values(user);
    return Response.json({ message: 'Received' });
};

export async function PUT(request: NextRequest) {
    try {
        const { userId, role, doctorEmail } = await request.json();
        const lowerCaseRole = role?.toLowerCase();

        // Possible values are doctor, receptionist
        if (!['doctor', 'receptionist'].includes(lowerCaseRole)) {
            return NextResponse.json({ error: 'Invalid role', success: false })
        }

        const client = await clerkClient();

        // Get current user and check if they have the role already
        const user = await client.users.getUser(userId);
        if (user.publicMetadata?.role === lowerCaseRole) {
            return NextResponse.json({ error: 'User already has predefined role. Please contact support.', success: false })
        }

        let doctor;

        // Get the doctor's user ID for receptionist role
        if (lowerCaseRole === 'receptionist') {
            const doctors = await client.users.getUserList({
                emailAddress: [doctorEmail]
            });
            if (!doctors || doctors.totalCount === 0) {
                return NextResponse.json({ error: 'Doctor donot exist. Please ask the doctor to sign up first. Thank you.', success: false })
            }
            const doctorIndex = doctors.data.findIndex((doctor) => doctor.emailAddresses[0].emailAddress === doctorEmail);
            if (doctorIndex === -1) {
                return NextResponse.json({ error: 'Doctor donot exist. Please ask the doctor to sign up first. Thank you.', success: false })
            }
            doctor = doctors.data[doctorIndex];
        }

        // Update user's role otherwise
        if (lowerCaseRole === 'receptionist') {
            await client.users.updateUserMetadata(userId, {
                publicMetadata: {
                    role: lowerCaseRole,
                    doctorId: doctor?.id
                }
            })
        } else {
            await client.users.updateUserMetadata(userId, {
                publicMetadata: {
                    role: lowerCaseRole
                }
            })
        }

        // Also update the role in the database
        await db.update(users)
            .set({ role: lowerCaseRole })
            .where(eq(users.userId, userId));

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error(error);
        return NextResponse.json({ success: false })
    }
}