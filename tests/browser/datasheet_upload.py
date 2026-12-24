# Run after `lovable auth-session --json --self` with an authorized catalog manager.
# Uses only disposable test PDFs; screenshots and downloads stay outside the repo.
import asyncio
import re
import urllib.request
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

async def main():
 Path('/tmp/browser/datasheet-upload').mkdir(parents=True, exist_ok=True)
 async with async_playwright() as p:
  browser = await p.chromium.launch(headless=True)
  context = await signed_in_context(browser, viewport={'width':1280,'height':1800})
  page = await context.new_page()
  page.on('pageerror', lambda e: print('PAGEERROR:',e))
  try:
   await page.goto('http://localhost:8080/#/technical-datasheets',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Upload Datasheet',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Upload Datasheet',exact=True).click()
   await expect(page.get_by_role('dialog',name='Upload Technical Datasheet',exact=True)).to_be_visible()
   await page.get_by_label('Datasheet Name *',exact=True).fill('Temporary catalog upload check')
   # Generate a valid disposable PDF through the app's installed PDF library.
   served = urllib.request.urlopen('http://localhost:8080/src/utils/pdfExport.ts').read().decode()
   pdf_module = re.search(r'import jsPDF from "([^"]+)"', served).group(1)
   raw = await page.evaluate("async (moduleUrl) => { const {jsPDF}=await import(moduleUrl); const doc=new jsPDF();doc.text('Temporary catalog check',20,20);return Array.from(new Uint8Array(doc.output('arraybuffer'))); }", pdf_module)
   path=Path('/tmp/browser/datasheet-upload/check.pdf'); path.write_bytes(bytes(raw))
   await page.get_by_label('PDF File *',exact=True).set_input_files(str(path))
   async with page.expect_response(lambda r: '/rest/v1/technical_datasheets' in r.url and r.request.method=='POST') as response:
    await page.get_by_role('button',name='Upload',exact=True).click()
   result=await response.value
   if not result.ok: raise AssertionError('Catalog insert failed: '+await result.text())
   await expect(page.get_by_text('Datasheet uploaded successfully',exact=True)).to_be_visible()
   row=page.get_by_role('row').filter(has_text='Temporary catalog upload check')
   await expect(row).to_be_visible()
   print('PASS: real PDF uploaded and catalog record displayed')
   await row.get_by_role('button').nth(0).click()
   viewer=page.get_by_role('dialog',name='Temporary catalog upload check',exact=True)
   await expect(viewer).to_be_visible()
   await expect(viewer.locator('iframe')).to_have_attribute('src',__import__('re').compile('^blob:'))
   print('PASS: private PDF retrieved and opened in viewer')
   await viewer.get_by_role('button',name='Close',exact=True).click()
   await row.get_by_role('button').nth(2).click()
   await expect(page.get_by_role('alertdialog')).to_be_visible()
   await page.get_by_role('button',name='Delete',exact=True).click()
   await expect(page.get_by_text('Datasheet deleted successfully',exact=True)).to_be_visible()
   await expect(row).to_have_count(0)
   print('PASS: test catalog and file deleted through the app')
   await page.screenshot(path='/tmp/browser/datasheet-upload/success.png')
   # Force a catalog save failure and verify the uploaded file is rolled back.
   await page.route('**/rest/v1/technical_datasheets*', lambda route: route.fulfill(status=400,content_type='application/json',body='{"message":"Test catalog save rejected"}') if route.request.method=='POST' else route.continue_())
   await page.get_by_role('button',name='Upload Datasheet',exact=True).click()
   await page.get_by_label('Datasheet Name *',exact=True).fill('Temporary rejected catalog check')
   await page.get_by_label('PDF File *',exact=True).set_input_files(str(path))
   async with page.expect_response(lambda r: '/storage/v1/object/datasheets' in r.url and r.request.method=='DELETE') as cleanup:
    await page.get_by_role('button',name='Upload',exact=True).click()
   assert (await cleanup.value).ok, 'Unsaved PDF cleanup failed'
   await expect(page.get_by_text('Test catalog save rejected',exact=True)).to_be_visible()
   print('PASS: failed catalog save removes its uploaded PDF')
  except Exception:
   print('FAILED at',page.url); print(await page.locator('body').aria_snapshot())
   await page.screenshot(path='/tmp/browser/datasheet-upload/failure.png'); raise
  finally: await browser.close()
asyncio.run(main())
