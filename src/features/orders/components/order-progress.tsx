import { Check, ChevronDown } from "lucide-react";
import { orderPresentation } from "../domain/order-presentation";
const ORDER_STEPS = ["Received", "Confirmed", "Preparing", "Packed", "Dispatched", "Delivered"];
export function OrderProgress({ status }: Readonly<{ status: string }>) {
  const presentation = orderPresentation(status);
  if (presentation.step < 0)
    return <p className="order-timeline-note">{presentation.description}</p>;
  return (
    <div className="order-progress">
      <div className="order-progress-caption">
        <strong>{presentation.label}</strong>
        <span>
          Stage {presentation.step + 1} of {ORDER_STEPS.length}
        </span>
      </div>
      <div
        className="order-progress-track"
        role="progressbar"
        aria-label="Order fulfilment stage"
        aria-valuemin={1}
        aria-valuemax={ORDER_STEPS.length}
        aria-valuenow={presentation.step + 1}
        aria-valuetext={presentation.label}
      >
        {ORDER_STEPS.map((label, index) => (
          <span key={label} data-reached={index <= presentation.step} aria-hidden="true" />
        ))}
      </div>
      <p className="order-progress-next">
        {presentation.step === ORDER_STEPS.length - 1
          ? "Delivery complete"
          : "Next: " + ORDER_STEPS[presentation.step + 1]}
      </p>
      <details className="order-timeline-disclosure">
        <summary>
          View all stages
          <ChevronDown aria-hidden="true" size={17} />
        </summary>
        <ol className="order-timeline" aria-label="Order fulfilment progress">
          {ORDER_STEPS.map((label, index) => (
            <li
              key={label}
              aria-current={index === presentation.step ? "step" : undefined}
              data-state={
                index < presentation.step
                  ? "complete"
                  : index === presentation.step
                    ? "current"
                    : "upcoming"
              }
            >
              <span aria-hidden="true">
                {index < presentation.step ? <Check size={15} /> : index + 1}
              </span>
              <div>
                <strong>{label}</strong>
                <small>
                  {index < presentation.step
                    ? "Completed"
                    : index === presentation.step
                      ? "Current stage"
                      : "Not reached yet"}
                </small>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
