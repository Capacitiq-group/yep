"use client";

import { useState } from "react";

import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Switch } from "@/components/ui/switch";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioOption } from "@/components/ui/radio-group";
import { Tooltip } from "@/components/ui/tooltip";
import { DateInput } from "@/components/ui/date-input";
import { ThemeSwitcher } from "@/components/theme/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { Settings, Share2, Trash2 } from "lucide-react";

/**
 * Live, interactive demonstrations for the design-system reference
 * page. Each demo keeps its own minimal state so QA can exercise the
 * real interaction states, not static screenshots.
 */

export function ThemeDemo() {
  return (
    <div className="flex flex-col items-start gap-3">
      <ThemeSwitcher name="demo-theme" />
      <p className="text-sm leading-relaxed text-ink-secondary">
        Switching here repaints the entire reference page — every token,
        card, button and form control on this page responds.
      </p>
    </div>
  );
}

export function ToastDemo() {
  const { notify } = useToast();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="secondary"
        onClick={() =>
          notify({
            title: "Preferences saved",
            message: "Your weekly review day is now Sunday.",
            variant: "success",
          })
        }
      >
        Success toast
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          notify({
            title: "Couldn't reach the server",
            message: "Check your connection and try again — nothing was lost.",
            variant: "error",
          })
        }
      >
        Error toast
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          notify({
            title: "Reminders are paused",
            message: "They resume the next time you open a scene.",
            variant: "info",
          })
        }
      >
        Info toast
      </Button>
    </div>
  );
}

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removed, setRemoved] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Open dialog
        </Button>
        <Button variant="outline" onClick={() => setConfirmOpen(true)}>
          Open destructive confirm
        </Button>
        {removed ? (
          <span className="text-sm font-bold text-positive">
            Scene archived (demo state cleared).
          </span>
        ) : null}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Episode review preview"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setOpen(false);
                notifyLater();
              }}
            >
              Looks right
            </Button>
          </>
        }
      >
        Dialogs use the native element: Escape closes, focus is trapped
        while open and restored when closed, and the background is inert.
        Panels are labelled by their title for screen readers.
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setRemoved(true);
          setConfirmOpen(false);
        }}
        title="Archive this scene?"
        body="The scene moves to your timeline as archived. Its record is kept — historical progress is never erased."
        confirmLabel="Archive scene"
        cancelLabel="Keep scene"
      />
    </div>
  );
}

function notifyLater() {
  // Placeholder for a real post-action toast in product flows.
}

export function DropdownDemo() {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-start gap-3">
      <DropdownMenu
        label="Scene actions"
        items={[
          {
            id: "settings",
            label: "Open scene settings",
            icon: Settings,
            onSelect: () => setSelected("Scene settings chosen"),
          },
          {
            id: "share",
            label: "Share progress",
            icon: Share2,
            onSelect: () => setSelected("Share chosen"),
          },
          {
            id: "archive",
            label: "Archive scene",
            icon: Trash2,
            disabled: true,
            onSelect: () => setSelected("Archive chosen"),
          },
        ]}
      />
      <p aria-live="polite" className="text-sm text-ink-secondary">
        {selected ?? "Use the keyboard: Enter or ArrowDown opens, arrows move, Escape closes."}
      </p>
    </div>
  );
}

export function TabsDemo() {
  return (
    <Tabs
      items={[
        {
          id: "scenes",
          label: "Scenes",
          content: (
            <p className="text-sm leading-relaxed text-ink-secondary">
              Scenes are the daily unit of the Season Story. This panel is a
              labelled tabpanel with keyboard support (Left/Right/Home/End).
            </p>
          ),
        },
        {
          id: "episodes",
          label: "Episodes",
          content: (
            <p className="text-sm leading-relaxed text-ink-secondary">
              Episodes group a week of scenes into something reviewable.
            </p>
          ),
        },
        {
          id: "proof",
          label: "Proof",
          content: (
            <p className="text-sm leading-relaxed text-ink-secondary">
              Proof is what actually happened — recorded, never invented.
            </p>
          ),
        },
      ]}
    />
  );
}

export function PaginationDemo() {
  const [page, setPage] = useState(2);

  return (
    <div className="flex flex-col gap-3">
      <Pagination page={page} totalPages={9} onPageChange={setPage} label="Demo pagination" />
      <p aria-live="polite" className="text-sm text-ink-secondary">
        Page {page} of 9
      </p>
    </div>
  );
}

export function FormControlsDemo() {
  const [search, setSearch] = useState("Marathon season");
  const [reminders, setReminders] = useState(true);
  const [reviewDay, setReviewDay] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <SearchInput
        aria-label="Search templates"
        placeholder="Search the template library"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onClear={() => setSearch("")}
      />

      <Textarea
        aria-label="Scene notes"
        placeholder="What did today's scene actually need?"
        defaultValue="A 25-minute focused block before lunch."
      />

      <div className="flex flex-wrap items-center gap-4">
        <DateInput aria-label="Target date" defaultValue="2027-01-15" />
        <IconButton aria-label="Scene settings" variant="secondary">
          <Settings size={18} strokeWidth={2.25} aria-hidden="true" />
        </IconButton>
      </div>

      <Switch
        id="demo-reminders"
        checked={reminders}
        onChange={(event) => setReminders(event.target.checked)}
        label="Send me reminders"
        hint="A switch keeps native checkbox semantics — it submits and toggles with the keyboard."
      />

      <RadioGroup
        legend="Weekly review"
        hint="Demonstrates the radio group primitive."
      >
        <RadioOption
          id="demo-review-none"
          name="demo-review"
          checked={reviewDay === null}
          onChange={() => setReviewDay(null)}
          label="No weekly review"
          description="Scenes continue without a scheduled check-in."
        />
        <RadioOption
          id="demo-review-sunday"
          name="demo-review"
          checked={reviewDay === "sunday"}
          onChange={() => setReviewDay("sunday")}
          label="Review on Sunday"
          description="A weekly episode review lands on Sunday evening."
        />
      </RadioGroup>
    </div>
  );
}

export function TooltipDemo() {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <Tooltip content="Tooltips clarify — essential text is always visible.">
        <Button variant="secondary">Hover or focus me</Button>
      </Tooltip>
      <Tooltip content="Escape also dismisses the tooltip." placement="bottom">
        <button
          type="button"
          className="text-sm font-bold text-accent-strong hover:underline"
        >
          A text trigger
        </button>
      </Tooltip>
    </div>
  );
}

export function ErrorStateDemo() {
  const [retries, setRetries] = useState(0);

  return (
    <div>
      <ErrorState
        body="We couldn't load the timeline. Your records are safe on the server."
        action={
          <Button variant="danger" onClick={() => setRetries((count) => count + 1)}>
            Reload timeline
          </Button>
        }
      />
      {retries > 0 ? (
        <p aria-live="polite" className="mt-3 text-center text-xs text-ink-muted">
          Reload attempted {retries} time{retries === 1 ? "" : "s"} (demo)
        </p>
      ) : null}
    </div>
  );
}
