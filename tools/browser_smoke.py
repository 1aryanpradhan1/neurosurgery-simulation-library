"""Optional integration test. Supply the HTTP root of the staged library, including any prefix."""
import argparse
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright


def exercise(browser, base, route, errors, mobile=False):
    page = browser.new_page(viewport={"width": 390, "height": 844} if mobile else {"width": 1440, "height": 900})
    page.set_default_timeout(45000)
    page.on("pageerror", lambda error: errors.append(f"{route}: {error}"))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}")
            if r.status >= 400 and r.url.startswith(base) else None)
    page.goto(urljoin(base, route), wait_until="domcontentloaded")
    page.wait_for_selector("#steps .active", state="attached")
    assert page.locator("#steps .active").count() == 1, route
    assert not page.locator("#noGL").is_visible(), route
    assert page.url.startswith(base)
    if route.startswith("pterional"):
        assert page.locator("#question button").count() == 3
        assert page.locator(".overviewTopic").count() == 14
        assert page.locator('#operativeVideoPanel[open]').count()
        assert "No timestamp" in page.locator("#clipTools").inner_text()
        page.locator("#stream").click()
        assert page.locator("body.allSteps #steps .active").count() == 1
        for button in page.locator("#question button").all():
            button.click()
            if page.locator("#question .correct").count():
                break
        assert page.locator("#question .correct").count() == 1
        page.locator("#useRehearse").click()
        page.locator("#reveal").click()
        assert page.locator("#response h4").count() >= 2
        page.locator("#useLearn").click()
        assert page.locator("#studyWork details summary").inner_text() == "Judgment & complications"
        page.locator("#tab-overview").click()
        assert page.locator("[data-recording]").count()
        page.locator("#tab-indications").click()
        assert page.locator("#chosenSteps [data-lesson]").count()
        page.locator("#tab-steps").click()
        page.locator("#pin").click()
        assert "Saved" in page.locator("#pin").inner_text()
        page.locator("#studyNext").click()
        assert "step=muscle&" not in page.url
        if not mobile:
            page.locator('[data-phase="sphenoid-ridge"]').click()
            page.wait_for_function("Math.abs(document.querySelector('#operativeVideo').currentTime - 167) < 1")
            assert page.locator("#operativeVideo").evaluate("v => v.paused")
    if route.startswith("acdf"):
        assert page.url.endswith("acdf/index.html?levels=3&construct=zero&from=home#sample")
        assert page.locator('[name=levels][value="3"]').is_checked()
        assert page.locator('[name=construct][value=zero]').is_checked()
        assert page.locator("[data-case-back]").evaluate("a => a.href") == urljoin(base, "index.html")
    if route.startswith("transfalcine"):
        assert page.url.endswith("transfalcine/index.html?from=cases")
    print("PASS", route, "mobile" if mobile else "desktop", flush=True)
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("--chrome", help="Optional path to a local Chrome executable")
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"
    assert urlsplit(base).scheme in ("http", "https")
    errors = []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=args.chrome, args=["--enable-unsafe-swiftshader"])
        page = browser.new_page()
        page.goto(urljoin(base, "procedures.html"), wait_until="domcontentloaded")
        page.locator('#list [data-name="Pterional"]').click()
        assert page.locator("#modal-action a").get_attribute("href").startswith("pterional-guide.html")
        page.close()
        reference = "pterional-guide.html?level=senior&step=muscle&muscle=split&study=Test"
        for route in [reference, "acdf-guide.html?levels=3&construct=zero&from=home#sample",
                      "transfalcine-guide.html?from=cases", "neonatal-mca/index.html",
                      "retrosigmoid-guide.html", "permanent-shunt.html?route=vs",
                      "pituitary-guide.html", "right-trigeminal-mvd.html"]:
            exercise(browser, base, route, errors)
        exercise(browser, base, reference, errors, mobile=True)
        browser.close()
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    main()
