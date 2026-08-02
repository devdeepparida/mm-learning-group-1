import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitCheckin } from '../api/checkinsClient';

const DEFAULT_QUEUE_ID = import.meta.env.VITE_DEFAULT_QUEUE_ID || 'clinic-a-main';

function validate({ queueId, patientName, dateOfBirth, confirmationCode }) {
  if (!queueId) {
    return 'A clinic/queue is required.';
  }
  const hasCode = confirmationCode.trim().length > 0;
  const hasNameDob = patientName.trim().length > 0 && dateOfBirth.trim().length > 0;
  if (!hasCode && !hasNameDob) {
    return 'Enter either your confirmation code, or your name and date of birth.';
  }
  return null;
}

// Check-in Form page (/checkin) — AC1 (successful check-in), AC2 (clear,
// non-technical error on no-match, entered data preserved for retry).
export default function CheckinPage() {
  const navigate = useNavigate();
  const [queueId] = useState(DEFAULT_QUEUE_ID);
  const [patientName, setPatientName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');
  const [formError, setFormError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError(null);

    const validationError = validate({ queueId, patientName, dateOfBirth, confirmationCode });
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    setIsSubmitting(true);

    try {
      const result = await submitCheckin({
        queueId,
        patientName: patientName.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        confirmationCode: confirmationCode.trim() || undefined,
      });
      navigate(`/status/${result.ticketId}`);
    } catch (err) {
      // AC2: clear, non-technical error; entered data is NOT cleared so
      // the patient can correct a typo and retry without re-typing.
      setSubmitError(
        err.status === 404
          ? err.body?.error || "We couldn't find a matching appointment for today. Please check your details and try again."
          : 'Something went wrong submitting your check-in. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h1>Check in</h1>
      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="confirmationCode">Confirmation code</label>
          <input
            id="confirmationCode"
            name="confirmationCode"
            type="text"
            value={confirmationCode}
            onChange={(e) => setConfirmationCode(e.target.value)}
            autoComplete="off"
          />
        </div>

        <p>— or —</p>

        <div>
          <label htmlFor="patientName">Full name</label>
          <input
            id="patientName"
            name="patientName"
            type="text"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            autoComplete="name"
          />
        </div>

        <div>
          <label htmlFor="dateOfBirth">Date of birth</label>
          <input
            id="dateOfBirth"
            name="dateOfBirth"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            autoComplete="bday"
          />
        </div>

        {formError && (
          <p role="alert" className="form-error">
            {formError}
          </p>
        )}
        {submitError && (
          <p role="alert" className="form-error">
            {submitError}
          </p>
        )}

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Checking in…' : 'Check in'}
        </button>
      </form>
    </main>
  );
}
