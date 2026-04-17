import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendBookingConfirmationEmail(email: string, bookingDetails: any) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('⚠️ RESEND_API_KEY is missing. Email not sent.');
    return;
  }

  if (!email || !email.includes('@')) {
    console.warn('⚠️ Invalid or missing recipient email. Skipping email sent.');
    return { success: false, error: 'Invalid email' };
  }

  try {
    // If a test recipient is defined in env, override the 'to' field (useful for Resend trial accounts)
    const finalRecipient = process.env.RESEND_TEST_RECIPIENT || email;

    if (process.env.RESEND_TEST_RECIPIENT) {
      console.log(`🧪 Test Override active: Redirecting email from ${email} to ${finalRecipient}`);
    }

    const { data, error } = await resend.emails.send({
      from: 'RedBus Elite <onboarding@resend.dev>', // Use onboarding@resend.dev for testing if domain not verified
      to: [finalRecipient],
      subject: `Booking Confirmed! PNR: ${bookingDetails.pnr}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; padding: 20px;">
          <h1 style="color: #f97316;">Booking Confirmed!</h1>
          <p>Hi ${bookingDetails.passengerName},</p>
          <p>Your journey from <strong>${bookingDetails.from}</strong> to <strong>${bookingDetails.to}</strong> is confirmed.</p>
          
          <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>PNR:</strong> ${bookingDetails.pnr}</p>
            <p style="margin: 5px 0;"><strong>Bus:</strong> ${bookingDetails.busName} (${bookingDetails.busType})</p>
            <p style="margin: 5px 0;"><strong>Date:</strong> ${bookingDetails.travelDate}</p>
            <p style="margin: 5px 0;"><strong>Seats:</strong> ${bookingDetails.seats.join(', ')}</p>
            <p style="margin: 5px 0;"><strong>Total Fare:</strong> ₹${bookingDetails.totalFare}</p>
          </div>
          
          <p>Please arrive at the boarding point 15 minutes before departure.</p>
          <p>Boarding Point: ${bookingDetails.boardingPoint}</p>
          
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #64748b;">Thank you for choosing RedBus Elite!</p>
        </div>
      `,
    });

    if (error) {
      if (error.name === 'validation_error') {
        console.error('❌ Resend Validation Error:', error.message);
        console.warn('💡 Tip: If you are using a Resend trial account, you can only send emails to the email address you used to sign up for Resend.');
        console.warn(`Attempted to send to: ${email}`);
      } else {
        console.error('❌ Resend Email Error:', error);
      }
      return { success: false, error };
    }

    console.log(`✅ Email sent successfully to ${email}. ID: ${data?.id}`);
    return { success: true, data };
  } catch (err) {
    console.error('❌ Failed to send email:', err);
    return { success: false, error: err };
  }
}

export async function sendCancellationEmail(email: string, bookingDetails: any) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('⚠️ RESEND_API_KEY is missing. Cancellation email not sent.');
    return;
  }

  try {
    const finalRecipient = process.env.RESEND_TEST_RECIPIENT || email;

    const { data, error } = await resend.emails.send({
      from: 'RedBus Elite <onboarding@resend.dev>',
      to: [finalRecipient],
      subject: `Booking Cancelled - PNR: ${bookingDetails.pnr}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; padding: 20px;">
          <h1 style="color: #ef4444;">Booking Cancelled</h1>
          <p>Hi ${bookingDetails.passengerName},</p>
          <p>Your booking for the journey from <strong>${bookingDetails.from}</strong> to <strong>${bookingDetails.to}</strong> has been successfully cancelled.</p>
          
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #fee2e2;">
            <p style="margin: 5px 0;"><strong>PNR:</strong> ${bookingDetails.pnr}</p>
            <p style="margin: 5px 0;"><strong>Date:</strong> ${bookingDetails.travelDate}</p>
            <p style="margin: 5px 0;"><strong>Refund Status:</strong> ${bookingDetails.refundStatus || 'Initiated'}</p>
            <p style="margin: 5px 0;"><strong>Amount to be Refunded:</strong> ₹${bookingDetails.totalFare}</p>
          </div>
          
          <p>The refund will be credited back to your original payment method within 5-7 business days.</p>
          
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #64748b;">If you didn't request this cancellation, please contact our support immediately.</p>
        </div>
      `,
    });

    if (error) {
      console.error('❌ Resend Cancellation Email Error:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (err) {
    console.error('❌ Failed to send cancellation email:', err);
    return { success: false, error: err };
  }
}
