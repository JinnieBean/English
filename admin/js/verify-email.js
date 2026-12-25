/**
 * verify-email.js — notice for admins whose email is not verified yet.
 * firestore.rules only lets a VERIFIED admin email write, so without this
 * every save fails with "Permission denied" and nothing says why.
 */
import { sendEmailVerification } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { friendlyError } from '../../assets/js/utils.js';

export function updateVerifyNotice(user, { send = sendEmailVerification, onVerified = () => location.reload() } = {}) {
    const box = document.getElementById('verify-notice');
    if (!box) return;
    box.hidden = !user || user.emailVerified;
    if (box.hidden) return;

    const msg = document.getElementById('verify-notice-msg');
    const sendBtn = document.getElementById('verify-send-btn');
    const checkBtn = document.getElementById('verify-check-btn');
    msg.textContent = `${user.email} is not verified, so Firebase blocks every save. Send the email, open its link, then check again.`;

    sendBtn.onclick = async () => {
        sendBtn.disabled = true;
        try {
            await send(user);
            msg.textContent = `Email sent to ${user.email}. Open its link (look in Spam too), then check again.`;
        } catch (err) {
            console.error(err);
            msg.textContent = friendlyError(err);
        } finally {
            sendBtn.disabled = false;
        }
    };

    checkBtn.onclick = async () => {
        checkBtn.disabled = true;
        try {
            await user.reload();
            if (user.emailVerified) {
                await user.getIdToken(true); // the rules read the token, not the account
                onVerified();
                return;
            }
            msg.textContent = `${user.email} is still not verified. Open the link in the email first.`;
        } catch (err) {
            console.error(err);
            msg.textContent = friendlyError(err);
        } finally {
            checkBtn.disabled = false;
        }
    };
}
