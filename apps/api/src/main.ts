import { buildApp } from "./app.js";
import { config } from "./config.js";
import { Container } from "./container.js";
import { db } from "./db/client.js";
import { CompositeNotifier } from "./notifications/notifier.js";

const container = new Container({
  db,
  notifier: new CompositeNotifier([]),
  secureCookies: config.NODE_ENV === "production",
});

const app = await buildApp({ db, container, webOrigin: config.WEB_ORIGIN, logger: config.NODE_ENV !== "test" });

setInterval(() => {
  container.draws.runDue().catch((error) => app.log.error(error));
}, 60_000);

await app.listen({ port: config.PORT, host: "0.0.0.0" });
