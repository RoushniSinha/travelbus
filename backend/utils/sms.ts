import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

export async function sendBookingConfirmationSMS(phone: string, bookingDetails: any) {
  if (!client || !fromNumber) {
    console.warn('⚠️ Twilio credentials missing. SMS not sent.');
    return { success: false, error: 'Twilio credentials missing' };
  }

  if (!phone) {
    console.warn('⚠️ Missing recipient phone number. Skipping SMS sent.');
    return { success: false, error: 'Missing phone' };
  }

  // Ensure phone number is in E.164 format
  const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;

  const message = `
TravelBus: Booking Confirmed!
PNR: ${bookingDetails.pnr}
From: ${bookingDetails.from}
To: ${bookingDetails.to}
Date: ${bookingDetails.travelDate}
Seats: ${bookingDetails.seats.join(', ')}
Boarding: ${bookingDetails.boardingPoint}
Happy Journey!
  `.trim();

  try {
    const result = await client.messages.create({
      body: message,
      from: fromNumber,
      to: formattedPhone
    });
    console.log(`✅ SMS sent successfully: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error: any) {
    if (error.code === 21608) {
      console.error('❌ Twilio Trial Restriction: Cannot send to unverified number', phone);
      console.warn('💡 Tip: In Twilio Trial mode, you must verify the recipient number at twilio.com/user/account/phone-numbers/verified');
      return { success: false, error: 'Unverified recipient number' };
    }
    console.error('❌ Twilio SMS Error:', error.message);
    return { success: false, error: error.message };
  }
}

export async function sendVerificationSMS(phone: string) {
  if (!client || !fromNumber) {
    return { success: false, error: 'Twilio credentials missing' };
  }

  const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;

  try {
    await client.messages.create({
      body: `TravelBus: Your phone number verification code is ${Math.floor(100000 + Math.random() * 900000)}.`,
      from: fromNumber,
      to: formattedPhone
    });
    return { success: true };
  } catch (error: any) {
    if (error.code === 21608) {
      return { success: false, error: 'Unverified Number', code: 21608 };
    }
    return { success: false, error: error.message };
  }
}
