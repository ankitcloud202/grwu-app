import { useSyncExternalStore } from "react";

/*
  The story runs from the visitor's own now to ten o'clock on their next day: the bar's clock tells it,
  the film's brief and the last screen name the day. The server cannot know any of it, so the page is
  sent with "Tomorrow", and with no clock.
*/
export const MEETING_HOUR = 10;

const day = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const meetingAfter = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, MEETING_HOUR);

/** "Wednesday 21:41", `part` (0 to 1) of the way from now to the meeting. */
export function storyClock(now: Date, part: number) {
  const at = new Date(now.getTime() + (meetingAfter(now).getTime() - now.getTime()) * part);
  return `${day.format(at)} ${time.format(at)}`;
}

const never = () => () => {};

/** The day of the meeting: "Thursday", or "Tomorrow" until the browser has said what today is. */
export const useMeetingDay = () =>
  useSyncExternalStore(
    never,
    () => day.format(meetingAfter(new Date())),
    () => "Tomorrow",
  );
