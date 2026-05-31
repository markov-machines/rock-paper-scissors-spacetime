import type { GameEvent } from "../game/types";

type EventLogProps = {
  events: GameEvent[];
};

export default function EventLog({ events }: EventLogProps) {
  return (
    <section className="panel log-panel">
      <div className="panel-header">
        <h2>Event Log</h2>
      </div>
      <ol className="event-log">
        {events
          .slice()
          .reverse()
          .map((event) => (
            <li key={event.id}>
              <span>Turn {event.turn}</span>
              {event.message}
            </li>
          ))}
      </ol>
    </section>
  );
}
