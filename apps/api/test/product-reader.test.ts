import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError } from "../src/http/app-error.js";
import { ProductReader } from "../src/wishlist/product-reader.js";
import { ApiClient } from "./support/client.js";
import { createTestApp, createTestDatabase, type TestApp } from "./support/test-app.js";

const kaspiPage = `<!doctype html><html><head>
<meta property="og:title" content="Купить Термокружка Stanley Classic 473 мл зеленый в Алматы – Магазин на Kaspi.kz">
<meta property="og:image" content="https://resources.cdn-kaspi.kz/img/m/p/stanley.jpg">
<meta property="product:price:amount" content="18990">
<meta property="product:price:currency" content="KZT">
<script type="application/ld+json">{"@context":"http://schema.org","@type":"Product","name":"Термокружка Stanley Classic 473 мл &#43; крышка","image":"https://resources.cdn-kaspi.kz/img/m/p/stanley-ld.jpg","offers":[{"@type":"AggregateOffer","lowPrice":null},{"@type":"Offer","price":"18990","priceCurrency":"KZT"}]}</script>
</head><body></body></html>`;

const metaOnly = `<html><head><meta content="Настольная игра Каркассон" property="og:title"><meta property="og:image" content="https://images.wbstatic.net/big/1.jpg"><meta property="product:price:amount" content="1290"><meta property="product:price:currency" content="RUB"></head></html>`;

function fakeHttp(routes: Record<string, () => Response>) {
  const requested: string[] = [];
  const http = (async (input: string | URL | Request) => {
    const url = String(input);
    requested.push(url);
    const route = routes[url];
    return route ? route() : new Response("not found", { status: 404 });
  }) as typeof fetch;
  return { http, requested };
}

const html = (body: string) => () => new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
const redirect = (to: string) => () => new Response(null, { status: 302, headers: { location: to } });

describe("product reader", () => {
  it("reads title, photo and price from a Kaspi product page", async () => {
    const { http } = fakeHttp({ "https://kaspi.kz/shop/p/stanley-1/": html(kaspiPage) });
    const product = await new ProductReader(http).read("https://kaspi.kz/shop/p/stanley-1/");
    expect(product).toEqual({
      url: "https://kaspi.kz/shop/p/stanley-1/",
      store: "kaspi",
      found: true,
      title: "Термокружка Stanley Classic 473 мл + крышка",
      imageUrl: "https://resources.cdn-kaspi.kz/img/m/p/stanley-ld.jpg",
      price: 18990,
    });
  });

  it("falls back to meta tags, cleans the title and drops prices in other currencies", async () => {
    const { http } = fakeHttp({ "https://www.wildberries.ru/catalog/1/detail.aspx": html(metaOnly) });
    const product = await new ProductReader(http).read("https://www.wildberries.ru/catalog/1/detail.aspx");
    expect(product).toMatchObject({ store: "wildberries", found: true, title: "Настольная игра Каркассон", price: null, imageUrl: "https://images.wbstatic.net/big/1.jpg" });
    const page = html('<meta property="og:title" content="Купить Пазл 1000 деталей в Астане – Магазин на Kaspi.kz">');
    const kaspi = fakeHttp({ "https://kaspi.kz/shop/p/puzzle-2/": page });
    expect((await new ProductReader(kaspi.http).read("https://kaspi.kz/shop/p/puzzle-2/")).title).toBe("Пазл 1000 деталей");
  });

  it("follows redirects only inside the marketplace", async () => {
    const inside = fakeHttp({ "https://kaspi.kz/p/1": redirect("/shop/p/stanley-1/"), "https://kaspi.kz/shop/p/stanley-1/": html(kaspiPage) });
    expect((await new ProductReader(inside.http).read("https://kaspi.kz/p/1")).found).toBe(true);

    const outside = fakeHttp({ "https://kaspi.kz/p/2": redirect("http://169.254.169.254/latest/meta-data/") });
    expect(await new ProductReader(outside.http).read("https://kaspi.kz/p/2")).toMatchObject({ store: "kaspi", found: false });
    expect(outside.requested).toEqual(["https://kaspi.kz/p/2"]);
  });

  it("keeps the store when the marketplace blocks robots", async () => {
    const { http } = fakeHttp({ "https://www.ozon.kz/product/x-1/": () => new Response("blocked", { status: 403, headers: { "content-type": "text/html" } }) });
    expect(await new ProductReader(http).read("https://www.ozon.kz/product/x-1/")).toEqual({
      url: "https://www.ozon.kz/product/x-1/",
      store: "ozon",
      found: false,
      title: null,
      imageUrl: null,
      price: null,
    });
  });

  it("refuses links that are not marketplaces, not https or on another port", async () => {
    const { http, requested } = fakeHttp({});
    const reader = new ProductReader(http);
    for (const url of ["https://example.com/item", "http://kaspi.kz/shop/p/1/", "https://kaspi.kz:8443/shop/p/1/", "https://kaspi.kz.evil.com/p/1", "not a link", "https://localhost/p"]) {
      await expect(reader.read(url)).rejects.toBeInstanceOf(AppError);
    }
    expect(requested).toEqual([]);
  });
});

describe("product preview route", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp(await createTestDatabase());
  });

  afterAll(async () => {
    await t.close();
  });

  it("needs a session and explains unsupported links", async () => {
    const anonymous = await new ApiClient(t.app).call("POST", "/wishlist/preview", { url: "https://kaspi.kz/shop/p/1/" });
    expect(anonymous.status).toBe(401);
    const user = await new ApiClient(t.app).register("Aigerim");
    const refused = await user.call("POST", "/wishlist/preview", { url: "https://example.com/item" });
    expect(refused).toMatchObject({ status: 400, body: { error: "STORE_UNSUPPORTED" } });
  });
});
