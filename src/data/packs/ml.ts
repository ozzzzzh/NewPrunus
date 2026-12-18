import type { TopicPack } from '../../types';

export const mlPack: TopicPack = {
  id: 'ml',
  title: 'Machine Learning & AI',
  subtitle: 'From first models to responsible, working AI features.',
  description:
    'Learn the workflow behind dependable ML: frame the problem, measure honestly, pick the right model and ship it with guardrails.',
  keywords: [
    'machine learning',
    'ml',
    'ai',
    'artificial intelligence',
    'deep learning',
    'neural network',
    'llm',
    'large language model',
    'prompt engineering',
    'rag',
    '机器学习',
    '人工智能',
    '深度学习',
    '大模型',
    '提示词',
  ],
  category: 'Data & AI',
  level: 'Intermediate',
  tags: ['Machine Learning', 'Python', 'LLMs', 'Evaluation'],
  stages: [
    {
      title: 'Foundations',
      summary:
        'Get the intuitions, framing skills and baselines that make everything later easier to learn.',
      concepts: [
        {
          title: 'Math you actually need',
          summary:
            'Build intuition for vectors, probability and gradients without getting stuck in proof-heavy detours.',
          practice:
            'Implement a dot product and one-dimensional gradient descent by hand, then check against NumPy.',
        },
        {
          title: 'Problem framing & data',
          summary:
            'Turn a vague goal into a prediction task with a clear label, a sensible baseline and a leak-free split.',
          practice:
            'Write a one-page problem brief for churn prediction: label, features, metric, baseline and data split.',
        },
        {
          title: 'Classic models first',
          summary:
            'Use linear and logistic regression, decision trees and k-nearest neighbors as fast, interpretable baselines.',
          practice:
            'Train logistic regression on a tabular dataset and compare it with a majority-class baseline.',
        },
      ],
    },
    {
      title: 'The core workflow',
      summary:
        'Build reproducible pipelines and choose evaluation metrics that match the real cost of mistakes.',
      concepts: [
        {
          title: 'Features & preprocessing',
          summary:
            'Handle scaling, encoding, missing values and feature pipelines so training and serving agree.',
          practice:
            'Build a scikit-learn ColumnTransformer with numeric and categorical pipelines inside a Pipeline.',
        },
        {
          title: 'Evaluation that tells the truth',
          summary:
            'Look past accuracy to precision, recall, F1 and ROC-AUC, and always compare against a baseline.',
          practice:
            'For fraud detection, compute precision and recall at a chosen threshold and explain the trade-off.',
        },
        {
          title: 'Overfitting & regularization',
          summary:
            'Diagnose the gap between training and validation performance, then reduce variance with more data, simpler models or regularization.',
          practice:
            'Train one model until it overfits, then add L2 regularization and plot train vs validation scores.',
        },
      ],
    },
    {
      title: 'Models that matter',
      summary:
        'Understand the strengths of tree ensembles, neural networks and modern language models.',
      concepts: [
        {
          title: 'Trees, forests & boosting',
          summary:
            'Use tree ensembles on tabular data, read feature importance critically and tune only the parameters that matter.',
          practice:
            'Compare a random forest and gradient-boosted trees on the same split using cross-validation.',
        },
        {
          title: 'Neural networks & embeddings',
          summary:
            'Understand layers, activations, loss functions and how embeddings turn items into useful vectors.',
          practice:
            'Train a small classifier on digits and inspect the nearest neighbors of three embeddings.',
        },
        {
          title: 'Transformers & LLMs',
          summary:
            'Build a practical mental model of tokens, attention and when to use prompting, RAG or fine-tuning.',
          practice:
            'For three product ideas, decide between prompting, RAG and fine-tuning, and justify the cost.',
        },
      ],
    },
    {
      title: 'Shipping & responsibility',
      summary:
        'Evaluate AI features systematically and operate them safely with feedback, monitoring and human judgment.',
      concepts: [
        {
          title: 'Evaluation & prompt experiments',
          summary:
            'Create a golden set, define pass criteria and compare prompt or model changes offline before they reach users.',
          practice:
            'Build a 30-example evaluation set with expected behaviors and run two prompt variants against it.',
        },
        {
          title: 'RAG & tool use',
          summary:
            'Give models relevant context and safe actions through retrieval, citations, structured outputs and scoped tools.',
          practice:
            'Sketch a RAG flow for internal docs: chunking, retrieval, citations, refusal cases and evaluation.',
        },
        {
          title: 'Monitoring & responsible AI',
          summary:
            'Watch for drift, quality regressions and misuse, and keep a human in the loop for high-impact decisions.',
          practice:
            'Write a launch checklist covering privacy, bias checks, monitoring, rollback and human escalation.',
        },
      ],
    },
  ],
  quiz: [
    {
      question:
        'A fraud dataset is 99% legitimate transactions. A model that always predicts “legitimate” reports 99% accuracy. Which metric best exposes the problem?',
      options: [
        'Training loss',
        'Precision and recall for the fraud class',
        'The R² score',
        'The number of features',
      ],
      answer: 1,
      explanation:
        'Accuracy is misleading on imbalanced data. Precision and recall on the minority class show that the model catches none of the fraud cases despite its high headline accuracy.',
    },
    {
      question: 'Which situation is data leakage?',
      options: [
        'Including a feature derived from the target that becomes known only after the outcome',
        'Using cross-validation on the training set',
        'Storing a dataset in cloud object storage',
        'Collecting more examples for the training set',
      ],
      answer: 0,
      explanation:
        'Leakage happens when training features contain information unavailable at prediction time or information about the target. It inflates validation scores and leads to disappointing production behavior.',
    },
    {
      question: 'What is the main role of retrieval-augmented generation (RAG)?',
      options: [
        'Retraining the model weights on every request',
        'Giving the model relevant retrieved context at answer time',
        'Compressing the model for mobile devices',
        'Guaranteeing that every answer is factually correct',
      ],
      answer: 1,
      explanation:
        'RAG retrieves relevant passages from an external source and supplies them in the prompt, improving grounding and freshness without changing model weights. It reduces hallucinations but does not eliminate them.',
    },
    {
      question: 'You use a train/validation/test split. What is the test set for?',
      options: [
        'Tuning hyperparameters after each experiment',
        'Estimating final generalization once, after model selection',
        'Balancing class frequencies in the training data',
        'Storing deployment configuration',
      ],
      answer: 1,
      explanation:
        'Hyperparameters and model choices are selected using the validation set. The test set is held back for one final, unbiased estimate after selection; repeatedly tuning on it leaks information.',
    },
    {
      question: 'Which evaluation design gives the strongest evidence that a new LLM prompt is better?',
      options: [
        'Reading the new prompt and deciding it sounds more professional',
        'Trying it on two examples that worked well',
        'Comparing pass rates on a fixed, diverse evaluation set with clear criteria',
        'Measuring how quickly the prompt returns tokens',
      ],
      answer: 2,
      explanation:
        'A fixed evaluation set with explicit pass criteria lets you compare variants on the same cases and catch regressions. Anecdotes and style judgments are noisy and easy to bias.',
    },
  ],
  resources: [
    { label: 'Google — Machine Learning Crash Course', url: 'https://developers.google.com/machine-learning/crash-course' },
    { label: 'scikit-learn — User guide', url: 'https://scikit-learn.org/stable/user_guide.html' },
    { label: 'Hugging Face — LLM Course', url: 'https://huggingface.co/learn/llm-course/chapter1/1' },
    { label: 'Google — Rules of ML', url: 'https://developers.google.com/machine-learning/guides/rules-of-ml' },
  ],
  snippets: {
    1: {
      language: 'python',
      label: 'A leak-free preprocessing pipeline',
      code: `from sklearn.compose import ColumnTransformer\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import OneHotEncoder, StandardScaler\nfrom sklearn.linear_model import LogisticRegression\n\npreprocess = ColumnTransformer([\n    ("num", StandardScaler(), ["age", "tenure"]),\n    ("cat", OneHotEncoder(handle_unknown="ignore"), ["plan", "region"]),\n])\n\nmodel = Pipeline([\n    ("prep", preprocess),\n    ("clf", LogisticRegression(max_iter=1000)),\n])\nmodel.fit(X_train, y_train)  # scalers and encoders learn only from training data`,
    },
  },
};
