import { NextRequest, NextResponse } from 'next/server';
import FormData from 'form-data';

const sendTelegramMessage = async (pdfData: string, phoneNumber: string): Promise<boolean> => {
    try {
        const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID!;
        const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;

        console.log("Processing PDF data...");

        const base64Content = pdfData.replace(/^data:application\/pdf;.*?base64,/, '');
        const pdfBuffer = Buffer.from(base64Content, 'base64');
        const form = new FormData();
        form.append('chat_id', TELEGRAM_CHAT_ID);

        form.append('document', pdfBuffer, {
            filename: `prescription_${phoneNumber}.pdf`,
            contentType: 'application/pdf',
        });

        form.append('caption', `Prescription for patient with contact: ${phoneNumber}`);
        const formHeaders = form.getHeaders();
        const response = await fetch(
            `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendDocument`,
            {
                method: 'POST',
                body: form.getBuffer(),
                headers: {
                    ...formHeaders,
                }
            }
        );

        if (!response.ok) {
            console.error('Telegram API returned an error status:', response.status);
            const errorText = await response.text();
            console.error('Response body:', errorText);
            return false;
        }

        const contentType = response.headers.get('content-type');

        try {
            if (contentType && contentType.includes('application/json')) {
                const result = await response.json();
                if (!result.ok) {
                    console.error('Telegram API response indicates failure:', result);
                    return false;
                }
            } else {
                const textResponse = await response.text();
                console.log("Non-JSON response:", textResponse.substring(0, 200));
            }

            console.log("PDF sent to Telegram successfully");
            return true;
        } catch (jsonError) {
            console.error("Failed to parse JSON response:", jsonError);
            const responseText = await response.clone().text();
            console.log("Raw response:", responseText.substring(0, 200));
            return response.ok;
        }
    } catch (error) {
        console.error('Error sending Telegram message:', error);
        return false;
    }
};

const sendWhatsappMessage = async (pdfData: string, phoneNumber: string): Promise<boolean> => {
    try {
        const WHATSAPP_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v22.0';
        const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
        const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;

        if (!WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_ACCESS_TOKEN) {
            console.error('WhatsApp API credentials not configured');
            return false;
        }

        console.log("Uploading PDF to WhatsApp API...");

        // Convert base64 to buffer
        const base64Content = pdfData.replace(/^data:application\/pdf;.*?base64,/, '');
        const pdfBuffer = Buffer.from(base64Content, 'base64');

        // Step 1: Upload file to get media ID
        const uploadForm = new FormData();
        uploadForm.append('messaging_product', 'whatsapp');
        uploadForm.append('file', pdfBuffer, {
            filename: `prescription_${phoneNumber}.pdf`,
            contentType: 'application/pdf',
        });

        const uploadResponse = await fetch(
            `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}/media`,
            {
                method: 'POST',
                body: uploadForm.getBuffer(),
                headers: {
                    ...uploadForm.getHeaders(),
                    'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`
                }
            }
        );

        if (!uploadResponse.ok) {
            console.error('WhatsApp media upload failed:', uploadResponse.status);
            const errorText = await uploadResponse.text();
            console.error('Response body:', errorText);
            return false;
        }

        const uploadResult = await uploadResponse.json();
        const mediaId = uploadResult.id;

        if (!mediaId) {
            console.error('No media ID returned from WhatsApp API');
            return false;
        }

        console.log(`Media uploaded successfully with ID: ${mediaId}`);

        // Step 2: Send message with the media ID
        const messageResponse = await fetch(
            `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`
                },
                body: JSON.stringify({
                    messaging_product: 'whatsapp',
                    recipient_type: 'individual',
                    to: phoneNumber,
                    type: "template",
                    template: {
                        name: "brizai_post_consultation",
                        language: {
                            code: "en"
                        },
                        components: [
                            {
                                type: "header",
                                parameters: [
                                    {
                                        type: "document",
                                        document: {
                                            id: mediaId,
                                            filename: `prescription_${phoneNumber}.pdf`
                                        },
                                    }
                                ]
                            }
                        ]
                    }
                })
            }
        );

        if (!messageResponse.ok) {
            console.error('WhatsApp message send failed:', messageResponse.status);
            const errorText = await messageResponse.text();
            console.error('Response body:', errorText);
            return false;
        }

        const messageResult = await messageResponse.json();
        console.log('WhatsApp message sent successfully:', messageResult);
        return true;
    } catch (error) {
        console.error('Error sending WhatsApp message:', error);
        return false;
    }
};

export async function POST(request: NextRequest) {
    try {
        const { phoneNumber, pdfData } = await request.json();

        if (!phoneNumber) {
            return NextResponse.json(
                { success: false, message: 'Phone number is required' },
                { status: 400 }
            );
        }

        if (!pdfData) {
            return NextResponse.json(
                { success: false, message: 'PDF data is required' },
                { status: 400 }
            );
        }

        let formattedPhone = phoneNumber;
        if (!phoneNumber.startsWith('+')) {
            formattedPhone = `+91${phoneNumber.replace(/^0/, '')}`;
        }

        const telegramSuccess = await sendTelegramMessage(pdfData, formattedPhone);
        if (!telegramSuccess) {
            return NextResponse.json(
                { success: false, message: 'Failed to send Telegram message' },
                { status: 500 }
            );
        }

        // Call the WhatsApp function
        const whatsappSuccess = await sendWhatsappMessage(pdfData, formattedPhone);

        return NextResponse.json({
            success: true,
            message: `Prescription sent to Telegram${whatsappSuccess ? ' and WhatsApp' : ', but WhatsApp sending failed'} (${formattedPhone})`,
        });

    } catch (error) {
        console.error('Error sending messages:', error);
        return NextResponse.json(
            {
                success: false,
                message: error instanceof Error ? error.message : 'Failed to send messages'
            },
            { status: 500 }
        );
    }
}
