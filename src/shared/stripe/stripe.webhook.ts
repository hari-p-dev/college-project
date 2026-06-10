import { Request, Response } from 'express';
import stripe from '../../shared/stripe/stripe.client';
import prisma from '../../db/prisma';
import logger from '../utils/logger';
import { Buffer } from 'buffer';

/**
 * Stripe Webhook Handler
 *
 * Registered webhook events:
 *  - payment_intent.succeeded
 *  - payment_intent.payment_failed
 *  - payment_intent.requires_action
 *  - payment_intent.canceled
 *  - charge.dispute.created
 *  - charge.dispute.updated
 *  - charge.dispute.closed
 *  - payout.created
 *  - payout.failed
 *  - account.updated
 *  - customer.subscription.updated
 *  - customer.subscription.deleted
 *  - invoice.payment_failed
 */
export async function handleStripeWebhook(req: Request, res: Response) {
    const sig = req.headers['stripe-signature'] as string;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
        logger.error('[Stripe Webhook] STRIPE_WEBHOOK_SECRET not set');
        return res.status(500).json({ error: 'Webhook secret not configured' });
    }

    let event: import('stripe').Stripe.Event;

    try {
        // req.rawBody is provided by the verify callback in app.ts
        const payload = (req as Request & { rawBody?: Buffer }).rawBody || req.body;
        event = stripe.webhooks.constructEvent(payload, sig, webhookSecret);
    } catch (err) {
        const error = err as Error;
        logger.error(`[Stripe Webhook] Signature verification failed: ${error.message}`);
        return res.status(400).json({ error: `Webhook signature verification failed: ${error.message}` });
    }

    logger.info(`[Stripe Webhook] Received event: ${event.type} | id: ${event.id}`);

    try {
        switch (event.type) {

            // ── Student Payment Events ───────────────────────────────────────
            case 'payment_intent.succeeded': {
                const pi = event.data.object as import('stripe').Stripe.PaymentIntent;
                const payment = await prisma.payment.findFirst({
                    where: { stripePaymentIntentId: pi.id }
                });

                if (payment) {
                    await prisma.payment.update({
                        where: { id: payment.id },
                        data: {
                            status: 'COMPLETED',
                            paidAt: new Date(),
                            transactionId: pi.id,
                        }
                    });

                    // Upgrade student role to full STUDENT (only if currently GUEST_STUDENT)
                    const student = await prisma.student.findUnique({
                        where: { id: payment.studentId }
                    });
                    if (student) {
                        const user = await prisma.user.findUnique({ where: { id: student.userId }, select: { role: true } });
                        if (user?.role === 'GUEST_STUDENT') {
                            await prisma.user.update({
                                where: { id: student.userId },
                                data: { role: 'STUDENT' }
                            });
                        }
                    }
                    logger.info(`[Stripe Webhook] payment_intent.succeeded → Payment ${payment.id} marked COMPLETED`);
                } else {
                    logger.warn(`[Stripe Webhook] payment_intent.succeeded → No payment found for PI: ${pi.id}`);
                }
                break;
            }

            case 'payment_intent.payment_failed': {
                const pi = event.data.object as import('stripe').Stripe.PaymentIntent;
                const payment = await prisma.payment.findFirst({
                    where: { stripePaymentIntentId: pi.id }
                });
                if (payment) {
                    await prisma.payment.update({
                        where: { id: payment.id },
                        data: { status: 'FAILED' }
                    });
                    logger.info(`[Stripe Webhook] payment_intent.payment_failed → Payment ${payment.id} marked FAILED`);
                }
                break;
            }

            case 'payment_intent.requires_action': {
                const pi = event.data.object as import('stripe').Stripe.PaymentIntent;
                // Payment needs additional authentication (e.g. 3D Secure)
                // Frontend handles this via Stripe.js — log for monitoring
                logger.info(`[Stripe Webhook] payment_intent.requires_action → PI: ${pi.id} awaiting customer action`);
                break;
            }

            case 'payment_intent.canceled': {
                const pi = event.data.object as import('stripe').Stripe.PaymentIntent;
                const payment = await prisma.payment.findFirst({
                    where: { stripePaymentIntentId: pi.id }
                });
                if (payment) {
                    await prisma.payment.update({
                        where: { id: payment.id },
                        data: { status: 'FAILED' }
                    });
                    logger.info(`[Stripe Webhook] payment_intent.canceled → Payment ${payment.id} marked FAILED`);
                }
                break;
            }

            // ── Dispute Events ───────────────────────────────────────────────
            case 'charge.dispute.created': {
                const dispute = event.data.object as import('stripe').Stripe.Dispute;
                logger.warn(`[Stripe Webhook] DISPUTE CREATED → charge: ${dispute.charge} | amount: ${dispute.amount} | reason: ${dispute.reason}`);
                // TODO: notify super-admin via email/alert system
                break;
            }

            case 'charge.dispute.updated': {
                const dispute = event.data.object as import('stripe').Stripe.Dispute;
                logger.warn(`[Stripe Webhook] DISPUTE UPDATED → charge: ${dispute.charge} | status: ${dispute.status}`);
                break;
            }

            case 'charge.dispute.closed': {
                const dispute = event.data.object as import('stripe').Stripe.Dispute;
                logger.info(`[Stripe Webhook] Dispute closed → charge: ${dispute.charge} | status: ${dispute.status}`);
                // If lost, mark payment as refunded
                if (dispute.status === 'lost') {
                    const payment = await prisma.payment.findFirst({
                        where: { transactionId: String(dispute.charge) }
                    });
                    if (payment) {
                        await prisma.payment.update({
                            where: { id: payment.id },
                            data: { status: 'REFUNDED' }
                        });
                        logger.info(`[Stripe Webhook] Dispute lost → Payment ${payment.id} marked REFUNDED`);
                    }
                }
                break;
            }

            // ── Payout Events ────────────────────────────────────────────────
            case 'payout.created': {
                const payout = event.data.object as import('stripe').Stripe.Payout;
                logger.info(`[Stripe Webhook] Payout created → id: ${payout.id} | amount: ${payout.amount} | arrival: ${payout.arrival_date}`);
                break;
            }

            case 'payout.failed': {
                const payout = event.data.object as import('stripe').Stripe.Payout;
                logger.error(`[Stripe Webhook] PAYOUT FAILED → id: ${payout.id} | failure_code: ${payout.failure_code} | failure_message: ${payout.failure_message}`);
                // TODO: alert super-admin about payout failure
                break;
            }

            // ── Account Events ───────────────────────────────────────────────
            case 'account.updated': {
                const account = event.data.object as import('stripe').Stripe.Account;
                logger.info(`[Stripe Webhook] Account updated → id: ${account.id} | charges_enabled: ${account.charges_enabled}`);
                break;
            }

            // ── Vendor Subscription Events ───────────────────────────────────
            case 'checkout.session.completed': {
                // Fires when vendor completes their hosted Checkout Session
                const session = event.data.object as import('stripe').Stripe.Checkout.Session;
                if (session.mode === 'subscription' && session.metadata?.tenantId) {
                    const subscriptionId = typeof session.subscription === 'string'
                        ? session.subscription
                        : session.subscription?.id;

                    if (subscriptionId) {
                        await prisma.tenant.update({
                            where: { id: session.metadata.tenantId },
                            data: {
                                stripeSubscriptionId: subscriptionId,
                                subscriptionStatus: 'active',
                            }
                        });
                        logger.info(`[Stripe Webhook] checkout.session.completed → Tenant ${session.metadata.tenantId} subscription activated: ${subscriptionId}`);
                    }
                }
                break;
            }

            // ── Vendor Subscription Events ───────────────────────────────────
            case 'customer.subscription.updated': {
                const sub = event.data.object as import('stripe').Stripe.Subscription;
                await prisma.tenant.updateMany({
                    where: { stripeSubscriptionId: sub.id },
                    data: { subscriptionStatus: sub.status }
                });
                logger.info(`[Stripe Webhook] Subscription updated → ${sub.id} | status: ${sub.status}`);
                break;
            }

            case 'customer.subscription.deleted': {
                const sub = event.data.object as import('stripe').Stripe.Subscription;
                await prisma.tenant.updateMany({
                    where: { stripeSubscriptionId: sub.id },
                    data: { subscriptionStatus: 'canceled' }
                });
                logger.info(`[Stripe Webhook] Subscription deleted → ${sub.id}`);
                break;
            }

            case 'invoice.payment_failed': {
                const invoice = event.data.object as import('stripe').Stripe.Invoice;
                const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
                if (customerId) {
                    await prisma.tenant.updateMany({
                        where: { stripeCustomerId: customerId },
                        data: { subscriptionStatus: 'past_due' }
                    });
                    logger.warn(`[Stripe Webhook] Invoice payment failed → customer: ${customerId} → tenant marked past_due`);
                }
                break;
            }

            default:
                logger.info(`[Stripe Webhook] Unhandled event type: ${event.type}`);
        }
    } catch (err) {
        const error = err as Error;
        logger.error(`[Stripe Webhook] Error processing event ${event.type}: ${error.message}`);
        return res.status(500).json({ error: 'Webhook processing failed' });
    }

    return res.json({ received: true });
}
