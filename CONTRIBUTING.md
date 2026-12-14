# Contributing

Thanks for helping. Anyone can open an issue or a pull request.

## Small changes

Typos, clearer wording, broken links, new examples and test fixes can go straight
to a pull request.

## Changes to the protocol

Anything that changes what an Agent or a Provider must do needs an enhancement
proposal first. That includes:

- adding, removing or changing a field, a status or an error code in a schema;
- changing a flow or a rule (MUST, SHOULD, MAY);
- adding a capability, an official extension or a transport.

Open an issue with the **Enhancement proposal** template. Describe the problem,
the change and who it affects. When the proposal is agreed, send the pull request
with the spec, schemas, examples and demo updated together, and link the issue.

Until the steering group has a charter, the editor (NMBR) merges proposals after
open discussion on the issue.

## Before you open a pull request

```bash
npm ci
npm test
npm run build
```

`npm test` fails when an example or demo payload no longer matches the schemas,
or when a page link breaks.

## Sign-off

By contributing, you agree that your contribution is licensed under
[Apache 2.0](LICENSE). Add a `Signed-off-by` line to each commit
(`git commit -s`) to confirm that you have the right to submit it, as described
in the [Developer Certificate of Origin](https://developercertificate.org/).

## Conduct

Please follow the [code of conduct](CODE_OF_CONDUCT.md).
