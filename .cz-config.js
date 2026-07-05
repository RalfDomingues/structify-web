module.exports = {
  types: [
    { value: 'feat', name: 'feat:     A new feature' },
    { value: 'fix', name: 'fix:      A bug fix' },
    { value: 'docs', name: 'docs:     Documentation only changes' },
    {
      value: 'style',
      name: 'style:    Changes that do not affect the meaning of the code',
    },
    {
      value: 'refactor',
      name: 'refactor: A code change that neither fixes a bug nor adds a feature',
    },
    {
      value: 'perf',
      name: 'perf:     A code change that improves performance',
    },
    {
      value: 'test',
      name: 'test:     Adding missing tests or correcting existing tests',
    },
    {
      value: 'build',
      name: 'build:    Changes that affect the build system or dependencies',
    },
    {
      value: 'ci',
      name: 'ci:       Changes to CI configuration files and scripts',
    },
    {
      value: 'chore',
      name: 'chore:    Other maintenance changes',
    },
    {
      value: 'revert',
      name: 'revert:   Reverts a previous commit',
    },
  ],

  messages: {
    type: "Select the type of change that you're committing:",
    subject: 'Write a short, imperative tense description of the change (max 86 chars):\n',
    body: 'Provide a longer description of the change: (press enter to skip)\n',
  },

  skipQuestions: ['scope', 'breaking', 'footer'],

  subjectLimit: 86,
};
