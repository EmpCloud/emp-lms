import { afterEach, describe, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { createInstance } from "i18next";
import axe from "axe-core";
import en from "@/locales/en.json";
import { LessonPlayer } from "./LessonPlayer";
import { VideoPlayer } from "./VideoPlayer";

afterEach(cleanup);

async function open(player: React.ReactNode) {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { translation: en } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>{player}</MemoryRouter>
    </I18nextProvider>,
  );
}

describe("accessible learner content", () => {
  it("renders TED pages in the provider player without native-video completion rules", async () => {
    const { container } = await open(<LessonPlayer lesson={{ id: "ted", title: "Speaking clearly", content_type: "video", content_url: "https://www.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen" }} isCompleted={false} onComplete={vi.fn()} onCheckpoint={vi.fn().mockResolvedValue(undefined)} />);
    expect(container.querySelector("video")).toBeNull();
    expect(screen.getByTitle("Speaking clearly")).toHaveAttribute("src", "https://embed.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen");
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
    expect(screen.queryByText(en.learnerExperience.videoRule)).not.toBeInTheDocument();
    expect(screen.queryByText(en.learnerExperience.noCaptions)).not.toBeInTheDocument();
  });
  it("shows actionable video errors without misleading saving or caption hints", async () => {
    const { container } = await open(<VideoPlayer src="https://example.com/broken.mp4" />);
    fireEvent.error(container.querySelector("video")!);
    expect(screen.getByRole("alert")).toHaveTextContent(en.learnerExperience.mediaError);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.learnerExperience.openResource })).toHaveAttribute("href", "https://example.com/broken.mp4");
    expect(screen.queryByText(en.learnerExperience.saveHint)).not.toBeInTheDocument();
    expect(screen.queryByText(en.learnerExperience.noCaptions)).not.toBeInTheDocument();
  });
  it("restores the saved position after media metadata loads and exposes captions", async () => {
    const { container } = await open(
      <VideoPlayer
        src="/lesson.mp4"
        position={42}
        captionsUrl="/captions.vtt"
        captionsLanguage="fr"
        title="Safety video"
      />,
    );
    const video = container.querySelector("video")!;
    Object.defineProperty(video, "duration", { value: 100 });
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(42);
    expect(video).toHaveAttribute("controls");
    expect(container.querySelector("track")).toHaveAttribute("srcLang", "fr");
    expect(video).toHaveAccessibleName("Safety video");
  });
  it("supports keyboard acknowledgement and completion and exposes a transcript", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const complete = vi.fn();
    const { container } = await open(
      <LessonPlayer
        lesson={{
          id: "doc",
          title: "Safety policy",
          content_type: "document",
          content_url: "https://example.com/policy.pdf",
          transcript_text: "Safety policy in plain text.",
        }}
        isCompleted={false}
        onComplete={complete}
        onCheckpoint={save}
      />,
    );
    const checkbox = screen.getByRole("checkbox", {
      name: "I have reviewed this resource",
    });
    const button = screen.getByRole("button", { name: "Mark Complete" });
    expect(button).toBeDisabled();
    const user = userEvent.setup();
    checkbox.focus();
    await user.keyboard(" ");
    await waitFor(() => expect(button).toBeEnabled());
    expect(save).toHaveBeenCalledWith({ review_acknowledged: true });
    button.focus();
    await user.keyboard("{Enter}");
    expect(complete).toHaveBeenCalledOnce();
    expect(
      screen.getByText("Transcript").closest("details"),
    ).toBeInTheDocument();
    const audit = await axe.run(container, {
      iframes: false,
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
      },
      rules: { "color-contrast": { enabled: false } },
    });
    expect(audit.violations).toEqual([]);
  });
  it("does not offer a manual completion bypass for SCORM or xAPI", async () => {
    await open(
      <LessonPlayer
        lesson={{ id: "scorm", title: "SCORM activity", content_type: "scorm" }}
        isCompleted={false}
        onComplete={vi.fn()}
        onCheckpoint={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Mark Complete" }),
    ).not.toBeInTheDocument();
  });
  it("keeps a failed acknowledgement unchecked and explains retry", async () => {
    await open(
      <LessonPlayer
        lesson={{
          id: "text",
          title: "Policy",
          content_type: "text",
          content_text: "Read this policy.",
        }}
        isCompleted={false}
        onComplete={vi.fn()}
        onCheckpoint={vi.fn().mockRejectedValue(new Error("offline"))}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    await screen.findByRole("alert");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(
      screen.getByRole("button", { name: "Mark Complete" }),
    ).toBeDisabled();
  });
});
