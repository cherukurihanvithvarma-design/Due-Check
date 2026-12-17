// The made-up mails have deadlines counted from the day the demo data was made. So the page
// pretends it is that day, otherwise every deadline would show as expired a few days later.
export function startClock(startAt) {
  const RealDate = Date;
  const shift = startAt - RealDate.now();

  class DemoDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + shift);
      else super(...args);
    }

    static now() {
      return RealDate.now() + shift;
    }
  }
  globalThis.Date = DemoDate;
}
